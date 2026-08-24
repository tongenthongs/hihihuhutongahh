const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const targetStr = `                return allCusts.map(u => {
                  const custOrders = adminLiveOrders.filter(o => {
                    if (o.status === 'BELUM_ORDER') return false;
                    const matchId = o.customer_id === u.id;
                    const matchPhone = !!(o.customer_phone && u.phone && o.customer_phone === u.phone);
                    const matchName = !!(o.customer_name && u.name && o.customer_name.toLowerCase() === u.name.toLowerCase());
                    const cCodeO = extractCustCode(o.customer_name);
                    const cCodeU = extractCustCode(u.name);
                    const matchCode = !!(cCodeO && cCodeU && cCodeO === cCodeU);
                    return matchId || matchPhone || matchName || matchCode;
                  });`;

const replacementStr = `                return allCusts.map(u => {
                  const custOrders = adminLiveOrders.filter(o => {
                    if (o.status === 'BELUM_ORDER') return false;
                    const byId = !!(o.customer_id && u.id && o.customer_id === u.id);
                    const byName = !!(o.customer_name && u.name && o.customer_name.toLowerCase() === u.name.toLowerCase());
                    const byUsername = !!((o as any).game_username && u.username && (o as any).game_username.toLowerCase() === u.username.toLowerCase());
                    return byId || byName || byUsername;
                  });`;

content = content.replace(targetStr, replacementStr);
fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log("Replaced customer orders logic");
