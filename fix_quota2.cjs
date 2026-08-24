const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf("{activeMenu === 'database-quota' && (");
if (sIdx > -1) {
  const eIdx = content.indexOf('      </main>', sIdx);
  if (eIdx > -1) {
    content = content.substring(0, sIdx) + content.substring(eIdx);
    fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
    console.log("Removed quota view successfully.");
  }
}
