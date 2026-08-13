// java/runtime.ts — __Cx helper class emitted as a separate top-level class in the same file.
// Java allows multiple non-public top-level classes per source file.
export const JAVA_CX_CLASS = String.raw`
class __Cx {
  static java.util.ArrayDeque<String> stack = new java.util.ArrayDeque<>();
  static long ops = 0; static long steps = 0; static boolean truncated = false;
  static final long OP_CEILING = 5000000L; static final long MAX_STEPS = 5000L;
  static { Runtime.getRuntime().addShutdownHook(new Thread(__Cx::summary)); }
  static String s(Object v){ if (v==null) return "null"; if (v instanceof int[]) return java.util.Arrays.toString((int[])v); if (v instanceof long[]) return java.util.Arrays.toString((long[])v); if (v instanceof double[]) return java.util.Arrays.toString((double[])v); if (v instanceof Object[]) return java.util.Arrays.deepToString((Object[])v); return String.valueOf(v); }
  static String esc(String x){ return x.replace("\\","\\\\").replace("\"","\\\""); }
  static void enter(String n){ stack.push(n); }
  static void exit(){ if(!stack.isEmpty()) stack.pop(); }
  static void t(int line, String vars){
    ops++;
    if (steps < MAX_STEPS) { steps++; String fn = stack.isEmpty()? "" : stack.peek();
      System.out.println("__CXT__{\"l\":"+line+",\"d\":"+stack.size()+",\"fn\":\""+fn+"\",\"ev\":\"step\",\"v\":{"+vars+"}}"); }
    else truncated = true;
    if (ops > OP_CEILING){ System.out.println("__CX__{\"ops\":"+ops+",\"hits\":{},\"truncated\":true}"); System.out.flush(); System.exit(0); }
  }
  static void summary(){ System.out.println("__CX__{\"ops\":"+ops+",\"hits\":{},\"truncated\":"+truncated+"}"); }
}`;
