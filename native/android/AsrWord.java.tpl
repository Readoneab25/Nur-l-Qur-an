package __PACKAGE__;

/** One recognised word with absolute times (seconds from the start of the listening session). */
final class AsrWord {
    final String text;
    final float start;
    final float end;
    AsrWord(String text, float start, float end) { this.text = text; this.start = start; this.end = end; }
    @Override public String toString() { return text + "[" + start + "-" + end + "]"; }
}
