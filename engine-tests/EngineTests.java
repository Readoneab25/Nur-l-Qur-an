import java.util.*;

/** Dependency-free tests for the pure-Java engine classes (run with plain javac + java in CI). */
public class EngineTests {
    static int fails = 0, checks = 0;
    static void eq(String name, Object a, Object b) { checks++; if (!Objects.equals(a, b)) { fails++; System.out.println("FAIL " + name + "\n  expected: " + b + "\n  actual:   " + a); } }
    static String words(List<AsrWord> l) { StringBuilder s = new StringBuilder(); for (AsrWord w : l) { if (s.length() > 0) s.append(' '); s.append(w.text); } return s.toString(); }
    static List<AsrWord> hyp(String text, float start, float per) { List<AsrWord> l = new ArrayList<>(); float t = start; for (String w : text.split(" ")) { if (w.isEmpty()) continue; l.add(new AsrWord(w, t, t + per)); t += per + 0.05f; } return l; }

    public static void main(String[] a) {
        // ---- WordSegmenter
        String[] tk = {"ب", "س", "م", "\u2581", "ا", "ل", "ل", "ه"};
        float[] ts = {0.0f, 0.04f, 0.08f, 0.12f, 0.2f, 0.24f, 0.28f, 0.32f};
        eq("segment explicit boundary", words(WordSegmenter.segment(tk, ts, 0, 1)), "بسم الله");
        String[] tk2 = {"\u2581ب", "س", "م", "\u2581ا", "ل", "ل", "ه"};
        eq("segment leading-marker", words(WordSegmenter.segment(tk2, new float[]{0, .04f, .08f, .2f, .24f, .28f, .32f}, 0, 1)), "بسم الله");
        eq("segment space token", words(WordSegmenter.segment(new String[]{"ا", " ", "ب", " ", " ", "ج"}, null, 0, 1)), "ا ب ج");
        eq("segment ignores specials", words(WordSegmenter.segment(new String[]{"<blk>", "ا", "<unk>", "ب"}, null, 0, 1)), "اب");
        eq("segment empty", WordSegmenter.segment(new String[0], null, 0, 1).size(), 0);
        List<AsrWord> seg = WordSegmenter.segment(tk, ts, 10f, 1f);
        eq("segment offset start", Math.round(seg.get(1).start * 100), 1020);
        eq("segment word end", Math.round(seg.get(0).end * 100), 1012);
        eq("segment repeated words kept", words(WordSegmenter.segment(new String[]{"ا","\u2581","ا","\u2581","ا"}, null, 0, 1)), "ا ا ا");
        eq("segment uniform fallback count", WordSegmenter.segment(new String[]{"ا","\u2581","ب"}, new float[]{0}, 0, 3).size(), 2);

        // ---- HypothesisStabilizer
        HypothesisStabilizer s = new HypothesisStabilizer();
        eq("first hypothesis commits nothing", s.update(hyp("بسم الله", 0f, 0.3f), false).size(), 0);
        eq("agreement commits prefix", words(s.update(hyp("بسم الله الرحمن", 0f, 0.3f), false)), "بسم الله");
        eq("committed so far", words(s.committed()), "بسم الله");
        eq("pending tail", words(s.pending()), "الرحمن");
        eq("next agree", words(s.update(hyp("بسم الله الرحمن الرحيم", 0f, 0.3f), false)), "الرحمن");
        eq("flush commits all", words(s.update(hyp("بسم الله الرحمن الرحيم", 0f, 0.3f), true)), "الرحيم");
        eq("total", words(s.committed()), "بسم الله الرحمن الرحيم");

        // flicker: a changed word must not be committed
        HypothesisStabilizer f = new HypothesisStabilizer();
        f.update(hyp("قل هو الله", 0f, 0.3f), false);
        eq("flicker keeps only agreed prefix", words(f.update(hyp("قل هو احد", 0f, 0.3f), false)), "قل هو");

        // sliding window: later decodes no longer contain early words
        HypothesisStabilizer w = new HypothesisStabilizer();
        w.update(hyp("ا ب ج د", 0f, 0.3f), false);
        w.update(hyp("ا ب ج د ه", 0f, 0.3f), false);
        eq("slide window committed", words(w.committed()), "ا ب ج د");
        List<AsrWord> slid = hyp("ج د ه و", 0.7f, 0.3f);   // window now starts later; 'ج د' were already committed
        w.update(slid, false);
        eq("no duplicates after slide (ه agreed in both decodes, so it is committed once)", words(w.committed()), "ا ب ج د ه");

        // repeated word is legitimate when it is new audio
        HypothesisStabilizer r = new HypothesisStabilizer();
        r.update(hyp("لا لا", 0f, 0.3f), false);
        eq("repeated word committed", words(r.update(hyp("لا لا لا", 0f, 0.3f), false)), "لا لا");

        // reset
        r.reset(); eq("reset", r.committed().size(), 0);

        System.out.println(checks + " checks, " + fails + " failures");
        if (fails > 0) System.exit(1);
    }
}
