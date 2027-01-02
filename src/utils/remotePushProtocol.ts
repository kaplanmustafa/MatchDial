// Only this device's Expo token, a fixed test message and no fixture/user data.
export function testPushPayload(token:string,turkish:boolean){
  if(!/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/.test(token))throw new Error("Invalid Expo token");
  return {to:token,title:"MatchDial",body:turkish?"Uzaktan bildirim testi başarılı.":"Remote notification test received.",sound:"default",ttl:60,data:{kind:"remote-push-test"}};
}
export function testPushAccepted(value:unknown):boolean{
  if(!value||typeof value!=="object")return false;
  const data=(value as {data?:unknown}).data;
  // Some API responses wrap the single ticket in an array.
  const ticket=Array.isArray(data)?data.length===1?data[0]:null:data;
  return !!ticket&&typeof ticket==="object"&&ticket.status==="ok"&&typeof ticket.id==="string"&&ticket.id.length>0;
}
