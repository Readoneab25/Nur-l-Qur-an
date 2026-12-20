package __PACKAGE__;

import java.util.ArrayList;
import java.util.List;

/** Turns CTC tokens + per-token times into words. Pure Java so it can be unit-tested on a normal JVM. */
final class WordSegmenter {
    private WordSegmenter() { }
    static final float FRAME = 0.04f;   // 10 ms shift x 4 subsampling

    private static boolean isSpecial(String t) { return t.length() > 2 && t.charAt(0) == '<' && t.charAt(t.length() - 1) == '>' && !t.equals("<sp>"); }
    private static boolean isBoundary(String t) { return t.equals(" ") || t.equals("\u2581") || t.equals("|") || t.equals("<sp>"); }

    /**
     * @param tokens     decoded tokens in order
     * @param times      time of each token in seconds from the start of the audio that was decoded (may be null)
     * @param offset     absolute time of that audio's first sample
     * @param windowSec  length of the decoded audio; used to spread tokens evenly if the model gave no times
     */
    static List<AsrWord> segment(String[] tokens, float[] times, float offset, float windowSec) {
        List<AsrWord> out = new ArrayList<>();
        if (tokens == null || tokens.length == 0) return out;
        boolean haveTimes = times != null && times.length == tokens.length;
        StringBuilder cur = new StringBuilder();
        float wStart = 0, wEnd = 0;
        for (int i = 0; i < tokens.length; i++) {
            String t = tokens[i];
            if (t == null || t.isEmpty() || isSpecial(t)) continue;
            float ts = haveTimes ? times[i] : (windowSec * i / tokens.length);
            boolean lead = t.charAt(0) == '\u2581';
            if (isBoundary(t) || lead) {
                flush(out, cur, wStart, wEnd, offset);
                if (isBoundary(t)) continue;
                t = t.substring(1);
                if (t.isEmpty()) continue;
            }
            if (cur.length() == 0) wStart = ts;
            cur.append(t);
            wEnd = ts + FRAME;
        }
        flush(out, cur, wStart, wEnd, offset);
        return out;
    }

    private static void flush(List<AsrWord> out, StringBuilder cur, float s, float e, float offset) {
        if (cur.length() == 0) return;
        out.add(new AsrWord(cur.toString(), offset + s, offset + e));
        cur.setLength(0);
    }
}
