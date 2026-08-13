import { MAX_STEPS, OP_CEILING } from '../../dynamic/trace';

// JS trace prelude — emits the shared __CXT__/__CX__ protocol compatible with parseTrace().
// Bakes numeric caps as literals at module-load time.
export const JS_TRACE_PRELUDE: string = `var __cx=(function(){
  var _stack=[],_ops=0,_steps=0,_truncated=false;
  var MAX_STEPS=${MAX_STEPS},OP_CEILING=${OP_CEILING};
  function g(fn){try{return fn();}catch(e){return undefined;}}
  function s(v){
    if(v===null||v===undefined)return String(v);
    try{
      if(typeof v==='object'||Array.isArray(v)){
        var r=JSON.stringify(v);
        return r.length>80?r.slice(0,77)+'...':r;
      }
      return String(v);
    }catch(e){return '<unprintable>';}
  }
  function enter(name){_stack.push(name);}
  function exit(){if(_stack.length)_stack.pop();}
  function t(line,varsObj){
    _ops++;
    if(_steps<MAX_STEPS){
      _steps++;
      var fn=_stack.length?_stack[_stack.length-1]:'';
      var d=_stack.length;
      process.stdout.write('__CXT__'+JSON.stringify({l:line,d:d,fn:fn,ev:'step',v:varsObj||{}})+'\\n');
    }else{
      _truncated=true;
    }
    if(_ops>OP_CEILING){
      process.stdout.write('__CX__'+JSON.stringify({ops:_ops,hits:{},truncated:true})+'\\n');
      process.exit(0);
    }
  }
  function summary(){
    process.stdout.write('__CX__'+JSON.stringify({ops:_ops,hits:{},truncated:_truncated})+'\\n');
  }
  process.on('exit',function(){summary();});
  return {g:g,s:s,enter:enter,exit:exit,t:t,summary:summary};
})();
`;
