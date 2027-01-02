import test from "node:test";
import assert from "node:assert/strict";
import {testPushPayload,testPushAccepted} from "../src/utils/remotePushProtocol.ts";
import {readFileSync} from "node:fs";
test("remote test is addressed only to a valid single token and contains no user data",()=>{
  const p=testPushPayload("ExponentPushToken[synthetic_123]",true);
  assert.equal(p.to,"ExponentPushToken[synthetic_123]");
  assert.deepEqual(p.data,{kind:"remote-push-test"});
  assert.equal(p.ttl,60);
  assert.throws(()=>testPushPayload("invalid",false));
  assert.throws(()=>testPushPayload("ExpoPushToken[a],ExpoPushToken[b]",false));
});
test("only a valid accepted ticket is accepted; not a delivery receipt",()=>{
  assert.equal(testPushAccepted({data:{status:"ok",id:"ticket"}}),true);
  assert.equal(testPushAccepted({data:[{status:"ok",id:"ticket"}]}),true);
  for(const value of [null,{}, {data:{status:"error"}},{data:{status:"ok"}},{data:[]}]) assert.equal(testPushAccepted(value),false);
});
test("production signing uses remote APNs only for the main app",()=>{
  const {expo}=JSON.parse(readFileSync(new URL("../app.json",import.meta.url)));
  assert.equal(expo.ios.entitlements["aps-environment"],"production");
  assert(!expo.plugins.includes("./plugins/withLocalNotificationsOnly"));
  for(const target of expo.extra.eas.build.experimental.ios.appExtensions) assert(!("aps-environment" in target.entitlements));
});
