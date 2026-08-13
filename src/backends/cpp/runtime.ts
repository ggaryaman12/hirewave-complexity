export const CPP_TRACE_HEADER = String.raw`
#include <iostream>
#include <vector>
#include <map>
#include <set>
#include <string>
#include <sstream>
#include <type_traits>
namespace __cx {
  static std::vector<std::string> stack;
  static long ops = 0; static long steps = 0;
  const long OP_CEILING = 5000000; const long MAX_STEPS = 5000; static bool truncated = false;
  // streamable detection
  template<class T, class = void> struct is_streamable : std::false_type {};
  template<class T> struct is_streamable<T, std::void_t<decltype(std::declval<std::ostream&>() << std::declval<T>())>> : std::true_type {};
}
template<class T> std::string __cx_str(const T& v){
  if constexpr (__cx::is_streamable<T>::value) { std::ostringstream o; o << v; return o.str(); }
  else return std::string("<unprintable>");
}
template<class T> std::string __cx_str(const std::vector<T>& v){ std::ostringstream o; o<<"["; for(size_t i=0;i<v.size();i++){ if(i)o<<","; o<<__cx_str(v[i]); } o<<"]"; return o.str(); }
template<class K,class V> std::string __cx_str(const std::map<K,V>& m){ std::ostringstream o; o<<"{"; bool f=true; for(auto&kv:m){ if(!f)o<<","; f=false; o<<__cx_str(kv.first)<<":"<<__cx_str(kv.second);} o<<"}"; return o.str(); }
template<class T> std::string __cx_str(const std::set<T>& s){ std::ostringstream o; o<<"{"; bool f=true; for(auto&x:s){ if(!f)o<<","; f=false; o<<__cx_str(x);} o<<"}"; return o.str(); }
struct __CxFrame { __CxFrame(const char* n){ __cx::stack.push_back(n); } ~__CxFrame(){ if(!__cx::stack.empty()) __cx::stack.pop_back(); } };
inline void __cxt(int line, const std::string& vars){
  __cx::ops++;
  if (__cx::steps < __cx::MAX_STEPS) {
    __cx::steps++;
    std::string fn = __cx::stack.empty() ? "" : __cx::stack.back();
    std::cout << "__CXT__{\"l\":" << line << ",\"d\":" << __cx::stack.size() << ",\"fn\":\"" << fn << "\",\"ev\":\"step\",\"v\":" << vars << "}\n";
  } else __cx::truncated = true;
  if (__cx::ops > __cx::OP_CEILING) { std::cout << "__CX__{\"ops\":" << __cx::ops << ",\"hits\":{},\"truncated\":true}\n"; std::cout.flush(); std::exit(0); }
}
inline void __cx_summary(){ std::cout << "__CX__{\"ops\":" << __cx::ops << ",\"hits\":{},\"truncated\":" << (__cx::truncated?"true":"false") << "}\n"; }
`;
