const fs = require('fs');
let content = fs.readFileSync('src/components/customer/CustomerChat.tsx', 'utf8');

content = content.replace("vibrate: [200, 100, 200] as any", "vibrate: [200, 100, 200]");
content = content.replace(
  "registration.showNotification('Pesan Baru dari Admin', {",
  "registration.showNotification('Pesan Baru dari Admin', {\n                  vibrate: [200, 100, 200],"
);
content = content.replace(/vibrate: \[200, 100, 200\]\s*\n\s*vibrate: \[200, 100, 200\],/, 'vibrate: [200, 100, 200],'); // oops double replace?

fs.writeFileSync('src/components/customer/CustomerChat.tsx', content, 'utf8');
