import {test} from "node:test";
import assert from "node:assert/strict";
import {target} from "../lib/inspect.ts";
test("normalizes domain and strips fragment",()=>{
 assert.equal(target("example.com/docs#first").href,"https://example.com/docs")
})
test("rejects local addresses, user credentials and non-web schemes",()=>{
 for (const x of ["localhost","127.0.0.1","file:///etc/test","https://a:b@example.com","https://example.com:4444","https://example.com/?token=x","http://test.local"]) assert.throws(()=>target(x))
})
