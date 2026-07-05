// Seeds the employee list from the original Excel template.
// Usage: npm run seed   (safe to re-run: skips names that already exist)
require('dotenv').config();
const { connectDB } = require('../src/db');
const { Employee } = require('../src/models');

// [name, rate] — rate taken from "(40)"/"(30)" in the Excel sheet.
// Names without a rate in the sheet default to 30 — adjust in the app if wrong.
const EMPLOYEES = [
  ['AGM Sir', 40],
  ['Mortuza', 40],
  ['Saiful Alam', 40],
  ['Md. Abdullah Al Mahmud', 40],
  ['Md. Ruhul Amin Rubel', 40],
  ['Md. Rashedul Islam', 40],
  ['Engr. Md. AL-Amin', 40],
  ['Md. Rifat Hasan', 40],
  ['Md. Faruk Hossain', 40],
  ['Ashaduzzaman Asad', 40],
  ['Rizaul Hasan', 40],
  ['Tousiur Rahman Nahid', 40],
  ['Md. Mijanur Rahman', 40],
  ['Kawser Alam (Anher)', 30],
  ['Ripon Mia', 30],
  ['Durjoy Mondol', 30],
  ['Tawhid', 30],
  ['Md Yousuf Ali', 40],
  ['Md. Raihan Khan', 30],
  ['Md. Eusuf Ali', 30],
  ['Sagir Ahmed (Tanin)', 30],
  ['Mr. Rumon Sikder', 30],
  ['Himel Ahmed', 30],
  ['Md. Ali Akber', 30],
  ['Md. Milon Mia', 30],
  ['Md. Mosharof', 30],
  ['Saddam', 30],
  ['Sadit Al Islam Saif', 30],
  ['Toyob IT', 30],
  ['Emon IT', 30],
  ['Morad Hossain', 30],
  ['Imam Hossain', 30],
  ['Md Nisan', 30],
  ['Md Sabbir', 30],
  ['Shakil', 30],
  ['Anik', 30],
  ['Nafiz', 30],
  ['Md Rakib', 30],
  ['Mostakim', 30],
  ['Naim', 30],
  ['Nazim', 30],
  ['Mohiuddin', 30],
];

async function run() {
  await connectDB();
  let added = 0;
  let order = 1;
  for (const [name, rate] of EMPLOYEES) {
    const exists = await Employee.findOne({ name });
    if (exists) {
      order++;
      continue;
    }
    await Employee.create({ name, rate, order: order++ });
    added++;
  }
  console.log(`Seed done. ${added} employees added, ${EMPLOYEES.length - added} already existed.`);
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
