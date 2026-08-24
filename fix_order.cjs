const fs = require('fs');
let content = fs.readFileSync('src/components/customer/CustomerChat.tsx', 'utf8');

const effectBlockStart = content.indexOf('  const prevChatsLengthRef = useRef(0);');
const effectBlockEnd = content.indexOf('  // ---------------------------------------------', effectBlockStart) + 50;

if (effectBlockStart > -1 && effectBlockEnd > -1) {
  const effectBlock = content.substring(effectBlockStart, effectBlockEnd);
  // Remove it from current position
  content = content.substring(0, effectBlockStart) + content.substring(effectBlockEnd);

  // Insert after currentOrderChats definition
  const insertTarget = '  }, [messages]);\n';
  const insertIndex = content.indexOf(insertTarget) + insertTarget.length;
  
  if (insertIndex > insertTarget.length - 1) {
    content = content.substring(0, insertIndex) + '\n' + effectBlock + content.substring(insertIndex);
    fs.writeFileSync('src/components/customer/CustomerChat.tsx', content, 'utf8');
    console.log('Fixed currentOrderChats order');
  } else {
    console.log('Target for insert not found');
  }
} else {
  console.log('Effect block not found');
}
