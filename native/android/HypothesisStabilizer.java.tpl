package __PACKAGE__;

import java.util.ArrayList;
import java.util.List;

/**
 * Turns a stream of changing hypotheses into words that never change (LocalAgreement-2):
 * a word is committed once two consecutive decodes agree on it. Works on absolute times, so a sliding
 * decode window cannot make already-committed words come back.
 */
final class HypothesisStabilizer {
    private final List<AsrWord> committed = new ArrayList<>();
    private List<AsrWord> prev = new ArrayList<>();
    private List<AsrWord> pending = new ArrayList<>();
    private float committedEnd = 0f;

    /** Tolerance for timing jitter between two decodes of the same audio. */
    static final float JITTER = 0.30f;

    List<AsrWord> committed() { return committed; }
    List<AsrWord> pending() { return pending; }
    float committedEnd() { return committedEnd; }

    void reset() { committed.clear(); prev = new ArrayList<>(); pending = new ArrayList<>(); committedEnd = 0f; }

    private List<AsrWord> fresh(List<AsrWord> hyp) {
        List<AsrWord> out = new ArrayList<>();
        for (AsrWord w : hyp) {
            if (w.end <= committedEnd + 0.02f) continue;                       // entirely inside committed audio
            if (w.start < committedEnd - JITTER) continue;                       // starts well inside committed audio
            if (!committed.isEmpty() && out.isEmpty()) {                        // same word again with slightly different timing
                AsrWord last = committed.get(committed.size() - 1);
                if (last.text.equals(w.text) && w.start < committedEnd + 0.10f) continue;
            }
            out.add(w);
        }
        return out;
    }

    /** @param flush commit everything (speech ended). @return the words committed by this update. */
    List<AsrWord> update(List<AsrWord> hypothesis, boolean flush) {
        List<AsrWord> cur = fresh(hypothesis);
        List<AsrWord> fresh = new ArrayList<>();
        int n;
        if (flush) n = cur.size();
        else {
            List<AsrWord> p = fresh(prev);
            n = 0;
            while (n < cur.size() && n < p.size() && cur.get(n).text.equals(p.get(n).text)) n++;
        }
        for (int i = 0; i < n; i++) { AsrWord w = cur.get(i); committed.add(w); fresh.add(w); committedEnd = Math.max(committedEnd, w.end); }
        pending = new ArrayList<>(cur.subList(n, cur.size()));
        prev = flush ? new ArrayList<>() : new ArrayList<>(cur);
        return fresh;
    }
}
