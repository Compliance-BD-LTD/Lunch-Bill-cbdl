// One-off: assign company email addresses to employees matched from the office list.
// Only fills employees whose email is currently EMPTY. Also updates the open sheet.
// Usage: node scripts/assign-emails.js
require('dotenv').config();
const { connectDB } = require('../src/db');
const { Employee, MonthSheet } = require('../src/models');

// DB employee name -> email (matched against the printed office email list)
const MAP = {
  'Mortuza': 'mortuza@compliancebd.com',
  'Saiful Alam': 'saiful@compliancebd.com',
  'Md. Abdullah Al Mahmud': 'hr@compliancebd.com',
  'Md. Ruhul Amin Rubel': 'rubel@compliancebd.com',
  'Md. Rashedul Islam': 'rashed@compliancebd.com',
  'Engr. Md. AL-Amin': 'amin@compliancebd.com',
  'Md. Rifat Hasan': 'rifat@compliancebd.com',
  'Md. Faruk Hossain': 'faruk@compliancebd.com',
  'Ashaduzzaman Asad': 'asad@compliancebd.com',
  'Tousiur Rahman Nahid': 'tousiur@compliancebd.com',
  'Md. Mijanur Rahman': 'mijan@compliancebd.com',
  'Kawser Alam (Anher)': 'k.alam@compliancebd.com',
  'Tawhid': 'design3@compliancebd.com',
  'Md Yousuf Ali': 'service3@compliancebd.com',
  'Md. Raihan Khan': 'raihan@compliancebd.com',
  'Sagir Ahmed (Tanin)': 'sagir@compliancebd.com',
  'Himel Ahmed': 'himel@compliancebd.com',
  'Md. Ali Akber': 'eng.ali@compliancebd.com',
  'Md. Milon Mia': 'milon@compliancebd.com',
  'Md. Mosharof': 'eng.mosarof@compliancebd.com',
  'Saddam': 'saddam@compliancebd.com',
  'Sadit Al Islam Saif': 'saif@compliancebd.com',
  'Imam Hossain': 'mizan.ctg@compliancebd.com',
};

async function run() {
  await connectDB();
  const open = await MonthSheet.findOne({ status: 'open' });
  let set = 0;
  let skipped = 0;

  for (const [name, email] of Object.entries(MAP)) {
    const emp = await Employee.findOne({ name });
    if (!emp) {
      console.log(`NOT FOUND in DB: ${name}`);
      continue;
    }
    if (emp.email && emp.email !== email) {
      console.log(`KEPT existing: ${name} -> ${emp.email} (list says ${email})`);
      skipped++;
      continue;
    }
    emp.email = email;
    await emp.save();
    if (open) {
      const row = open.rows.find((r) => String(r.employee) === String(emp._id));
      if (row) row.email = email;
    }
    console.log(`SET: ${name} -> ${email}`);
    set++;
  }
  if (open) await open.save();
  console.log(`\nDone. ${set} emails set, ${skipped} kept as-is. Open sheet updated: ${open ? 'yes' : 'no open month'}`);
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
