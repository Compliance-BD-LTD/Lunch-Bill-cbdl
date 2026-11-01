const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, trim: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, required: true, default: 'staff' },
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0 },
}, { timestamps: true });

const roleSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  permissions: { type: [String], default: [] },
}, { timestamps: true });

const auditLogSchema = new mongoose.Schema({
  actor: { id: String, username: String, name: String, role: String },
  action: { type: String, required: true },
  entity: { type: String, required: true },
  entityId: String,
  label: String,
  context: { sheetId: String, rowId: String, employeeId: String, year: Number, month: Number, day: Number },
  before: mongoose.Schema.Types.Mixed,
  after: mongoose.Schema.Types.Mixed,
}, { timestamps: { createdAt: true, updatedAt: false } });
auditLogSchema.index({ createdAt: -1, _id: -1 });
auditLogSchema.index({ 'actor.username': 1, createdAt: -1 });
auditLogSchema.index({ entityId: 1, entity: 1, createdAt: -1 });

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    rate: { type: Number, required: true, min: 0, default: 30 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const sheetRowSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
  name: { type: String, required: true },
  email: { type: String, default: '' },
  rate: { type: Number, required: true },
  // Keep removed employees' meals so reactivation can restore the same row.
  hidden: { type: Boolean, default: false },
  // meals["5"] = number of meals on day 5
  meals: { type: Map, of: Number, default: {} },
});

const bazarItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  cost: { type: Number, required: true, min: 0 },
});

const bazarEntrySchema = new mongoose.Schema(
  {
    // Kept as YYYY-MM-DD so the selected local date never shifts with timezone.
    date: { type: String, required: true },
    items: { type: [bazarItemSchema], default: [] },
  },
  { timestamps: true }
);

const monthSheetSchema = new mongoose.Schema(
  {
    year: { type: Number, required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    rows: [sheetRowSchema],
    guest: {
      rate: { type: Number, default: 30 },
      meals: { type: Map, of: Number, default: {} },
    },
    bazarEntries: { type: [bazarEntrySchema], default: [] },
    closedAt: Date,
    emailsSentAt: Date,
    autoEmailedAt: Date,
  },
  { timestamps: true }
);

monthSheetSchema.index({ year: 1, month: 1 }, { unique: true });
monthSheetSchema.set('toJSON', {
  flattenMaps: true,
  transform(doc, result) {
    result.rows = visibleRows(result);
    return result;
  },
});

function visibleRows(sheet) {
  return sheet.rows.filter((row) => !row.hidden);
}

function rowTotals(row) {
  let meals = 0;
  for (const v of row.meals.values()) meals += v || 0;
  return { meals, amount: meals * row.rate };
}

function sheetTotals(sheet) {
  let meals = 0;
  let amount = 0;
  for (const row of visibleRows(sheet)) {
    const t = rowTotals(row);
    meals += t.meals;
    amount += t.amount;
  }
  let guestMeals = 0;
  for (const v of sheet.guest.meals.values()) guestMeals += v || 0;
  const guestAmount = guestMeals * (sheet.guest.rate || 0);
  return {
    meals,
    amount,
    guestMeals,
    guestAmount,
    grandMeals: meals + guestMeals,
    grandAmount: amount + guestAmount,
  };
}

function bazarEntryTotal(entry) {
  return (entry.items || []).reduce((total, item) => total + (Number(item.cost) || 0), 0);
}

function bazarTotal(sheet) {
  return (sheet.bazarEntries || []).reduce((total, entry) => total + bazarEntryTotal(entry), 0);
}

module.exports = {
  User: mongoose.model('User', userSchema),
  Role: mongoose.model('Role', roleSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  Employee: mongoose.model('Employee', employeeSchema),
  MonthSheet: mongoose.model('MonthSheet', monthSheetSchema),
  rowTotals,
  visibleRows,
  sheetTotals,
  bazarEntryTotal,
  bazarTotal,
};
