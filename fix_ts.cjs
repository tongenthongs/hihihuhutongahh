const fs = require('fs');
let content = fs.readFileSync('src/components/customer/CustomerChat.tsx', 'utf8');

content = content.replace("lastMessage.senderId === 'admin'", "lastMessage.sender_id === 'admin'");
content = content.replace("vibrate: [200, 100, 200]", "vibrate: [200, 100, 200] as any");

fs.writeFileSync('src/components/customer/CustomerChat.tsx', content, 'utf8');
