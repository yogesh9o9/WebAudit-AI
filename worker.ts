import {inspect} from "./lib/inspect";
export default {
  async fetch(request: Request, env: {DB:D1Database}){
    if (new URL(request.url).pathname !== "/api/audit") return new Response("Not found", {status:404});
    return inspect(request,env.DB);
  }
};
