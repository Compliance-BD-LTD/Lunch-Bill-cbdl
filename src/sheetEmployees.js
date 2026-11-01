const { Employee, MonthSheet } = require('./models');

// Reconcile on reads too, so employees removed before this fix disappear.
// Closed sheets retain the visibility captured when they were closed.
async function refreshEmployeeVisibility(sheet) {
  if (!sheet || sheet.status !== 'open') return sheet;
  const employees = await Employee.find({ _id: { $in: sheet.rows.map((row) => row.employee).filter(Boolean) } })
    .select('_id active').lean();
  const inactive = new Set(employees.filter((employee) => !employee.active).map((employee) => String(employee._id)));
  for (const row of sheet.rows) row.hidden = inactive.has(String(row.employee));
  return sheet;
}

async function findMonthSheet(id) {
  return refreshEmployeeVisibility(await MonthSheet.findById(id));
}

module.exports = { refreshEmployeeVisibility, findMonthSheet };
