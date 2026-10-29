(function () {
  'use strict';

  const translations = {
    bn: {
      appTitle: 'খাবারের হিসাব',
      pageTitle: 'দুপুরের খাবারের হিসাব — Compliance BD Ltd.',
      loginTitle: 'প্রবেশ করুন — দুপুরের খাবারের হিসাব',
      language: 'ভাষা', bangla: 'বাংলা', english: 'English', logout: 'বের হোন',
      username: 'ব্যবহারকারীর নাম', password: 'পাসওয়ার্ড', login: 'প্রবেশ করুন', loggingIn: 'প্রবেশ করা হচ্ছে…',
      tabSheet: '📋 মাসিক হিসাব', tabDay: '✅ দিনের খাবার এন্ট্রি', tabEmployees: '👥 কর্মী তালিকা', tabHistory: '🗂️ আগের মাসের হিসাব',
      noOpenMonth: 'কোনো মাস চালু নেই', startMonthHelp: 'খাবারের হিসাব রাখা শুরু করতে একটি নতুন মাস চালু করুন।', startNewMonth: 'নতুন মাস চালু করুন',
      sheetHint: '💡 একটি ঘরে চাপ দিলে ১টি খাবার যোগ হবে বা মুছে যাবে। বেশি সংখ্যা দিতে দুবার চাপ দিন; মোবাইলে কিছুক্ষণ চেপে ধরুন। অতিথির ঘরে প্রতিবার চাপ দিলে ১টি করে খাবার যোগ হবে।',
      previousDay: 'আগের দিন', nextDay: 'পরের দিন',
      addEmployee: 'নতুন কর্মী যোগ করুন', name: 'নাম', emailMonthly: 'ইমেইল (মাসিক বিল পাঠানোর জন্য)',
      rate30: 'প্রতি খাবার 30 টাকা', rate40: 'প্রতি খাবার 40 টাকা', customRate: 'অন্য মূল্য…', add: 'যোগ করুন',
      syncEmployees: '＋ নতুন কর্মীদের চলতি মাসের হিসাবে আনুন', syncEmployeesTitle: 'নতুন যোগ করা কর্মীদের চলতি মাসের খোলা হিসাবে যুক্ত করুন', showInactive: 'নিষ্ক্রিয় কর্মী দেখুন',
      open: 'চালু', closed: 'বন্ধ', meals: 'খাবার', total: 'মোট', guest: 'অতিথি', currentMonth: 'চলতি মাস',
      pdf: '🧾 PDF', download: '⬇️ ডাউনলোড', sendEmails: '📧 ইমেইল পাঠান', guestRate: 'অতিথির খাবারের মূল্য', closeMonth: '🔒 মাস বন্ধ করুন', reopen: '🔓 আবার চালু করুন',
      totalBazar: 'মোট বাজার', addBazar: 'বাজারের হিসাব যোগ করুন', viewBazar: 'বাজারের হিসাব দেখুন',
      guestMealRate: 'অতিথির প্রতি খাবারের মূল্য', cancel: 'বাতিল', save: 'সংরক্ষণ করুন', guestRateUpdated: 'অতিথির খাবারের মূল্য পরিবর্তন হয়েছে।', monthReopened: '{month} আবার চালু হয়েছে।',
      itemNamePlaceholder: 'পণ্যের নাম (যেমন: চাল)', cost: 'খরচ', removeItem: 'এই পণ্যটি মুছুন', itemCount: '{count}টি পণ্য',
      edit: 'সম্পাদনা', delete: 'মুছুন', editBazar: 'বাজারের হিসাব সম্পাদনা', bazarDetails: 'বাজারের বিস্তারিত', totalBazarCost: 'মোট বাজার খরচ',
      bazarDate: 'বাজারের তারিখ', addAnotherItem: '+ আরেকটি পণ্য যোগ করুন', thisDateTotal: 'এই তারিখের মোট', cancelEdit: 'সম্পাদনা বাতিল', close: 'বন্ধ করুন',
      updateBazar: 'পরিবর্তন সংরক্ষণ করুন', saveBazar: 'বাজারের হিসাব সংরক্ষণ করুন', dateWiseBazar: 'তারিখ অনুযায়ী বাজারের হিসাব', noBazar: 'এই মাসে এখনো বাজারের হিসাব যোগ করা হয়নি।',
      deleteBazarConfirm: '{date}-এর বাজারের হিসাব মুছে ফেলবেন?', bazarDeleted: 'বাজারের হিসাব মুছে ফেলা হয়েছে।', bazarUpdated: 'বাজারের হিসাব পরিবর্তন হয়েছে।', bazarSaved: 'বাজারের হিসাব সংরক্ষণ হয়েছে।',
      invalidBazarRow: 'প্রতিটি লাইনে পণ্যের নাম ও সঠিক খরচ লিখুন।',
      serial: 'ক্রম', employeeName: 'কর্মীর নাম', meal: 'খাবার', amount: 'টাকা', dayNumber: '{name} — {day} তারিখ', clear: 'মুছুন',
      newMonthStarted: 'নতুন মাস চালু হয়েছে।', closeMonthQuestion: '{month} বন্ধ করবেন?', closeMonthSummary: 'মোট {meals}টি খাবার — {amount} (অতিথির {guestMeals}টি খাবারসহ)।',
      closeMonthHelp: 'মাস বন্ধ করার পর এই হিসাব আর পরিবর্তন করা যাবে না এবং পরের মাস চালু করা যাবে। আগের মাসের হিসাব থেকে এটি দেখা, PDF নেওয়া ও ইমেইল পাঠানো যাবে।', monthClosed: '{month} বন্ধ হয়েছে ✔',
      sendBillsTitle: '{month}-এর খাবারের বিল পাঠান', sendBillsHelp: 'প্রত্যেক কর্মী তাঁর নিজের তারিখ, মোট খাবার ও টাকার হিসাব ইমেইলে পাবেন।',
      workersHaveEmail: '{count} জন কর্মীর ইমেইল আছে।', workersNoEmail: ' {count} জনের ইমেইল নেই—তাঁদের বাদ দেওয়া হবে। কর্মী তালিকা থেকে ইমেইল যোগ করতে পারবেন।',
      alreadySent: '⚠️ {date}-এ একবার পাঠানো হয়েছে। আবার পাঠালে সবার কাছে পুনরায় ইমেইল যাবে।', sendEmailCount: '{count}টি ইমেইল পাঠান', sending: 'পাঠানো হচ্ছে…',
      emailResult: 'ইমেইল পাঠানোর ফলাফল', emailResultSummary: '{sent}টি পাঠানো হয়েছে, {failed}টি ব্যর্থ, {skipped}টি বাদ গেছে।', done: 'শেষ করুন',
      startMonthFirst: 'প্রথমে মাসিক হিসাব থেকে একটি নতুন মাস চালু করুন।', marked: '{marked}/{total} জনের এন্ট্রি হয়েছে', notLinked: 'কোনো কর্মীর সঙ্গে যুক্ত নয়', perMeal: 'প্রতি খাবার', ratePerMeal: 'প্রতি খাবার {rate} টাকা', increaseMeal: 'খাবারের সংখ্যা বাড়ান', decreaseMeal: 'খাবারের সংখ্যা কমান',
      activeEmployees: '{count} জন সক্রিয় কর্মী', noEmail: 'ইমেইল নেই', inactive: 'নিষ্ক্রিয়', editEmployeeTitle: 'কর্মীর তথ্য পরিবর্তন করুন', deactivate: 'নিষ্ক্রিয় করুন', reactivate: 'আবার সক্রিয় করুন',
      email: 'ইমেইল', ratePlaceholder: 'প্রতি খাবারের মূল্য (টাকা)', employeeReactivated: '{name} আবার সক্রিয় হয়েছেন।', employeeDeactivated: '{name} নিষ্ক্রিয় হয়েছেন।',
      employeeSaved: 'তথ্য সংরক্ষণ হয়েছে; চলতি মাসের হিসাবও হালনাগাদ হয়েছে।', customRatePrompt: 'প্রতি খাবারের মূল্য (টাকা):', employeeAddedSheet: '{name}-কে চলতি মাসের হিসাবে যোগ করা হয়েছে ✔', employeeAddedNoMonth: 'কর্মী যোগ হয়েছে; এখনো কোনো মাস চালু নেই।',
      noEmployees: 'এখনো কোনো কর্মী নেই। ওপরের ফর্ম থেকে একজন কর্মী যোগ করুন।', employeesSynced: '{count} জন কর্মী মাসিক হিসাবে যোগ হয়েছেন।', employeesAlreadySynced: 'সব সক্রিয় কর্মী ইতিমধ্যে মাসিক হিসাবে আছেন।',
      workers: 'কর্মী', bazar: 'বাজার', sentOn: 'পাঠানো', view: '👁 দেখুন', emails: '📧 ইমেইল', noMonths: 'এখনো কোনো মাসের হিসাব নেই।',
      tk: 'টাকা', requestFailed: 'অনুরোধটি সম্পন্ন করা যায়নি।', networkError: 'সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করুন।', emailSendFailed: 'ইমেইলটি পাঠানো যায়নি।', notLoggedIn: 'আপনি লগইন করেননি।', wrongLogin: 'ব্যবহারকারীর নাম অথবা পাসওয়ার্ড সঠিক নয়।', loginFailed: 'প্রবেশ করা যায়নি।',
      nameRequired: 'কর্মীর নাম লিখুন।', employeeNotFound: 'কর্মীকে খুঁজে পাওয়া যায়নি।', invalidMonth: 'সঠিক মাস ও বছর নির্বাচন করুন।', noActiveEmployees: 'কোনো সক্রিয় কর্মী নেই। প্রথমে কর্মী যোগ করুন।',
      sheetNotFound: 'মাসিক হিসাবটি খুঁজে পাওয়া যায়নি।', closedEditError: 'এই মাসটি বন্ধ আছে। পরিবর্তন করতে হলে আবার চালু করুন।', rowNotFound: 'কর্মীর সারিটি পাওয়া যায়নি।', invalidDay: 'সঠিক দিন নির্বাচন করুন।',
      invalidBazarDate: 'এই মাসের একটি সঠিক তারিখ নির্বাচন করুন।', invalidBazarItems: 'অন্তত একটি পণ্যের নাম ও সঠিক খরচ লিখুন।', bazarNotFound: 'বাজারের হিসাবটি খুঁজে পাওয়া যায়নি।', duplicateBazar: 'এই তারিখের বাজারের হিসাব আগে থেকেই আছে। সেটি সম্পাদনা করুন।',
      noOpenMonthShort: 'কোনো মাস চালু নেই।', mailConfigError: 'ইমেইল পাঠানোর ব্যবস্থা এখনো কনফিগার করা হয়নি।',
      monthStillOpen: 'আরেকটি মাস এখনো চালু আছে। সেটি বন্ধ করে নতুন মাস চালু করুন।', monthAlreadyExists: 'এই মাসের হিসাব আগে থেকেই আছে।', anotherMonthOpen: 'আরেকটি মাস চালু আছে। সেটি বন্ধ করে এই মাস আবার চালু করুন।',
      month1: 'জানুয়ারি', month2: 'ফেব্রুয়ারি', month3: 'মার্চ', month4: 'এপ্রিল', month5: 'মে', month6: 'জুন', month7: 'জুলাই', month8: 'আগস্ট', month9: 'সেপ্টেম্বর', month10: 'অক্টোবর', month11: 'নভেম্বর', month12: 'ডিসেম্বর',
      weekday0: 'রবিবার', weekday1: 'সোমবার', weekday2: 'মঙ্গলবার', weekday3: 'বুধবার', weekday4: 'বৃহস্পতিবার', weekday5: 'শুক্রবার', weekday6: 'শনিবার',
      weekdayShort0: 'রবি', weekdayShort1: 'সোম', weekdayShort2: 'মঙ্গল', weekdayShort3: 'বুধ', weekdayShort4: 'বৃহঃ', weekdayShort5: 'শুক্র', weekdayShort6: 'শনি'
    },
    en: {
      appTitle: 'Lunch Bill', pageTitle: 'Lunch Bill — Compliance BD Ltd.', loginTitle: 'Login — Lunch Bill', language: 'Language', bangla: 'বাংলা', english: 'English', logout: 'Logout',
      username: 'Username', password: 'Password', login: 'Login', loggingIn: 'Logging in…',
      tabSheet: '📋 Sheet', tabDay: '✅ Day Entry', tabEmployees: '👥 Employees', tabHistory: '🗂️ History',
      noOpenMonth: 'No open month', startMonthHelp: 'Start a new month to begin tracking lunch bills.', startNewMonth: 'Start New Month', sheetHint: '💡 Tap a cell to mark 1 meal or clear it. Double-tap (or long-press on mobile) to enter a bigger number. Guest row: each tap adds 1 guest meal.',
      previousDay: 'Previous day', nextDay: 'Next day', addEmployee: 'Add Employee', name: 'Name', emailMonthly: 'Email (for monthly bill)', rate30: '30 Tk / meal', rate40: '40 Tk / meal', customRate: 'Custom rate…', add: 'Add', syncEmployees: '＋ Add new employees to current sheet', syncEmployeesTitle: 'Add newly added employees to the current open sheet', showInactive: 'Show inactive',
      open: 'Open', closed: 'Closed', meals: 'Meals', total: 'Total', guest: 'Guest', currentMonth: 'Current month', pdf: '🧾 PDF', download: '⬇️ Download', sendEmails: '📧 Send Emails', guestRate: 'Guest rate', closeMonth: '🔒 Close Month', reopen: '🔓 Reopen', totalBazar: 'Total Bazar', addBazar: 'Add Bazar', viewBazar: 'View Bazar',
      guestMealRate: 'Guest meal rate', cancel: 'Cancel', save: 'Save', guestRateUpdated: 'Guest rate updated.', monthReopened: '{month} reopened.',
      itemNamePlaceholder: 'Item name (e.g. Rice)', cost: 'Cost', removeItem: 'Remove item', itemCount: '{count} item(s)', edit: 'Edit', delete: 'Delete', editBazar: 'Edit Bazar', bazarDetails: 'Bazar Details', totalBazarCost: 'Total Bazar Cost', bazarDate: 'Bazar date', addAnotherItem: '+ Add another item', thisDateTotal: 'This date total', cancelEdit: 'Cancel edit', close: 'Close', updateBazar: 'Update Bazar', saveBazar: 'Save Bazar', dateWiseBazar: 'Date-wise Bazar', noBazar: 'No bazar has been added for this month.', deleteBazarConfirm: 'Delete bazar for {date}?', bazarDeleted: 'Bazar deleted.', bazarUpdated: 'Bazar updated.', bazarSaved: 'Bazar saved.', invalidBazarRow: 'Enter an item name and valid cost in every row.',
      serial: 'Sl', employeeName: 'Employee Name', meal: 'Meal', amount: 'Amount', dayNumber: '{name} — Day {day}', clear: 'Clear', newMonthStarted: 'New month started.', closeMonthQuestion: 'Close {month}?', closeMonthSummary: 'Total {meals} meals — {amount} (including {guestMeals} guest meals).', closeMonthHelp: 'After closing, the sheet becomes read-only and you can start the next month. You can still view it, download the PDF and send emails from History.', monthClosed: '{month} closed ✔',
      sendBillsTitle: 'Send lunch bills — {month}', sendBillsHelp: 'Each worker gets their own bill: dates, total meals and amount.', workersHaveEmail: '{count} workers have an email address.', workersNoEmail: ' {count} have none and will be skipped. Add emails in the Employees tab.', alreadySent: '⚠️ Already sent on {date}. Sending again will email everyone again.', sendEmailCount: 'Send {count} emails', sending: 'Sending…', emailResult: 'Email result', emailResultSummary: '{sent} sent, {failed} failed, {skipped} skipped.', done: 'Done',
      startMonthFirst: 'Start a new month on the Sheet tab first.', marked: '{marked}/{total} marked', notLinked: 'not linked to anyone', perMeal: 'per meal', ratePerMeal: '{rate} Tk/meal', increaseMeal: 'Increase meal count', decreaseMeal: 'Decrease meal count', activeEmployees: '{count} active employees', noEmail: 'no email', inactive: 'INACTIVE', editEmployeeTitle: 'Edit employee', deactivate: 'Deactivate', reactivate: 'Reactivate', email: 'Email', ratePlaceholder: 'Rate (Tk/meal)', employeeReactivated: '{name} reactivated.', employeeDeactivated: '{name} deactivated.', employeeSaved: 'Saved. Open sheet updated too.', customRatePrompt: 'Rate (Tk per meal):', employeeAddedSheet: '{name} added to the current sheet ✔', employeeAddedNoMonth: 'Employee added (no open month yet).', noEmployees: 'No employees yet. Add one above.', employeesSynced: '{count} employee(s) added to the sheet.', employeesAlreadySynced: 'Sheet already has all active employees.',
      workers: 'workers', bazar: 'Bazar', sentOn: 'sent', view: '👁 View', emails: '📧 Emails', noMonths: 'No months yet.', tk: 'Tk', networkError: 'Cannot connect to the server. Check your internet connection.', emailSendFailed: 'The email could not be sent.',
      requestFailed: 'Request failed.', notLoggedIn: 'Not logged in.', wrongLogin: 'Wrong username or password.', loginFailed: 'Login failed.', nameRequired: 'Name is required.', employeeNotFound: 'Employee not found.', invalidMonth: 'Invalid year/month.', noActiveEmployees: 'No active employees. Add employees first.', sheetNotFound: 'Sheet not found.', closedEditError: 'This month is closed. Reopen it to edit.', rowNotFound: 'Row not found.', invalidDay: 'Invalid day.', invalidBazarDate: 'Choose a valid date in this month.', invalidBazarItems: 'Add at least one item with a valid name and cost.', bazarNotFound: 'Bazar entry not found.', duplicateBazar: 'Bazar for this date already exists. Edit that entry instead.', noOpenMonthShort: 'No open month.', mailConfigError: 'Email delivery is not configured yet.', monthStillOpen: 'Another month is still open. Close it before starting a new month.', monthAlreadyExists: 'A sheet for this month already exists.', anotherMonthOpen: 'Another month is open. Close it before reopening this month.',
      month1: 'January', month2: 'February', month3: 'March', month4: 'April', month5: 'May', month6: 'June', month7: 'July', month8: 'August', month9: 'September', month10: 'October', month11: 'November', month12: 'December',
      weekday0: 'Sunday', weekday1: 'Monday', weekday2: 'Tuesday', weekday3: 'Wednesday', weekday4: 'Thursday', weekday5: 'Friday', weekday6: 'Saturday', weekdayShort0: 'S', weekdayShort1: 'M', weekdayShort2: 'T', weekdayShort3: 'W', weekdayShort4: 'T', weekdayShort5: 'F', weekdayShort6: 'S'
    }
  };

  Object.assign(translations.en, {
    mealRateLabel: 'Meal rate', sheetMealChanges: 'Meal activity', sheetChangesHelp: 'The latest editor appears below each meal count. Click their name for that cell’s history. Refresh to load staff changes.',
    adminOnlyLabel: 'Admin only', changedBy: 'Changed by', cellHistory: 'Meal change history', noMealChanges: 'No meal changes recorded for this sheet yet.',
    refreshLabel: 'Refresh', dayLabel: 'Day {day}', mealDay: 'Meal date', fieldLabel: 'Field', noValueChange: 'No values changed.',
    yesLabel: 'Yes', noLabel: 'No', statusLabel: 'Status', bazarItemsLabel: 'Items and cost', yearLabel: 'Year', monthLabel: 'Month', closedTime: 'Closed at',
    passwordChangedLabel: 'Password changed', addedToSheetLabel: 'Added to current sheet', sentCount: 'Emails sent', failedCount: 'Failed emails', skippedCount: 'Skipped emails', reasonLabel: 'Reason',
    rememberMe: 'Remember me (30 days)', showPassword: 'Show password', hidePassword: 'Hide password',
    tabUsers: 'Users & Roles', tabAudit: 'Log Report', users: 'Users', roles: 'Roles', addUser: 'Add User', addRole: 'Add Role',
    editUser: 'Edit User', editRole: 'Edit Role', role: 'Role', roleName: 'Role name', permissions: 'Permissions',
    roleAdmin: 'Admin', roleStaff: 'Staff', roleViewer: 'Viewer', active: 'Active', builtInRole: 'Built-in role',
    noUsers: 'No users have been created yet.', usersHelp: 'Create a separate login for each person. Staff can enter meals and bazar. Viewers can only view reports.',
    passwordHelp: 'Any non-empty password is accepted, including simple passwords.', passwordOptional: 'New password (leave blank to keep the current password)',
    saved: 'Saved.', removed: 'Removed.', deleteUserConfirm: 'Delete user {name}? They will no longer be able to log in.',
    deleteRoleConfirm: 'Delete role {name}?', permissionMeals: 'Enter / edit / clear meals', permissionBazar: 'Add / edit / delete bazar',
    permissionEmployees: 'Manage employees', permissionMonths: 'Create / close / reopen months and change guest rate',
    permissionEmails: 'Send bill emails', permissionAudit: 'View activity log reports', all: 'All', filter: 'Filter', reset: 'Reset',
    actor: 'User', action: 'Action', entity: 'Record type', target: 'Record', time: 'Time (Dhaka)', changes: 'Changes',
    fromDate: 'From date', toDate: 'To date', before: 'Before', after: 'After', noLogs: 'No activity matches these filters.',
    auditPage: 'Page {page} of {pages} · {total} records', previous: 'Previous', next: 'Next',
    actionCreate: 'Created / entered', actionUpdate: 'Edited', actionDelete: 'Removed / cleared', actionClose: 'Closed',
    actionReopen: 'Reopened', actionLogin: 'Logged in', actionLogout: 'Logged out', actionSendEmails: 'Sent emails',
    entityEmployee: 'Employee', entityMonth: 'Month sheet', entityMeal: 'Meal', entityGuest: 'Guest meals / rate',
    entityBazar: 'Bazar', entityRow: 'Sheet row', entityUser: 'User account', entityRole: 'Role', entitySession: 'Login session',
    auditHelp: 'Activity is recorded from this update onward. Dates and times use Dhaka time.',
    permissionDenied: 'You do not have permission for this action.', adminOnly: 'Only admins can manage users and roles.',
    loginThrottled: 'Too many login attempts. Try again in a minute.',
  });
  Object.assign(translations.bn, {
    mealRateLabel: 'প্রতি খাবারের মূল্য', sheetMealChanges: 'খাবার পরিবর্তনের হিসাব', sheetChangesHelp: 'খাবারের সংখ্যার নিচে সর্বশেষ পরিবর্তনকারীর নাম দেখাবে। নামে চাপ দিলে ওই ঘরের আগের পরিবর্তনগুলো দেখা যাবে। স্টাফের নতুন পরিবর্তন দেখতে রিফ্রেশ করুন।',
    adminOnlyLabel: 'শুধু অ্যাডমিন', changedBy: 'পরিবর্তন করেছেন', cellHistory: 'এই খাবারের পরিবর্তনের ইতিহাস', noMealChanges: 'এই মাসের খাবার পরিবর্তনের কোনো রেকর্ড এখনো নেই।',
    refreshLabel: 'রিফ্রেশ', dayLabel: '{day} তারিখ', mealDay: 'খাবারের তারিখ', fieldLabel: 'তথ্য', noValueChange: 'কোনো তথ্য পরিবর্তন হয়নি।',
    yesLabel: 'হ্যাঁ', noLabel: 'না', statusLabel: 'অবস্থা', bazarItemsLabel: 'পণ্য ও খরচ', yearLabel: 'বছর', monthLabel: 'মাস', closedTime: 'বন্ধের সময়',
    passwordChangedLabel: 'পাসওয়ার্ড পরিবর্তন', addedToSheetLabel: 'চলতি মাসে যোগ হয়েছে', sentCount: 'পাঠানো ইমেইল', failedCount: 'ব্যর্থ ইমেইল', skippedCount: 'বাদ দেওয়া ইমেইল', reasonLabel: 'কারণ',
    rememberMe: 'আমাকে মনে রাখুন (৩০ দিন)', showPassword: 'পাসওয়ার্ড দেখুন', hidePassword: 'পাসওয়ার্ড লুকান',
    tabUsers: 'ইউজার ও রোল', tabAudit: 'লগ রিপোর্ট', users: 'ইউজার তালিকা', roles: 'রোল তালিকা', addUser: 'নতুন ইউজার', addRole: 'নতুন রোল',
    editUser: 'ইউজার সম্পাদনা', editRole: 'রোল সম্পাদনা', role: 'রোল', roleName: 'রোলের নাম', permissions: 'অনুমতি',
    roleAdmin: 'অ্যাডমিন', roleStaff: 'স্টাফ', roleViewer: 'দর্শক', active: 'সক্রিয়', builtInRole: 'সিস্টেম রোল',
    noUsers: 'এখনো কোনো ইউজার তৈরি করা হয়নি।', usersHelp: 'প্রত্যেকের জন্য আলাদা লগইন তৈরি করুন। স্টাফ খাবার ও বাজারের এন্ট্রি দিতে পারবেন। দর্শক শুধু হিসাব দেখতে পারবেন।',
    passwordHelp: 'সহজ পাসওয়ার্ডসহ যেকোনো পাসওয়ার্ড দেওয়া যাবে। শুধু খালি রাখা যাবে না।', passwordOptional: 'নতুন পাসওয়ার্ড (আগেরটি রাখতে খালি রাখুন)',
    saved: 'সংরক্ষণ হয়েছে।', removed: 'মুছে ফেলা হয়েছে।', deleteUserConfirm: '{name} ইউজারকে মুছে ফেলবেন? তিনি আর লগইন করতে পারবেন না।',
    deleteRoleConfirm: '{name} রোলটি মুছে ফেলবেন?', permissionMeals: 'খাবার এন্ট্রি / সম্পাদনা / মুছে ফেলা', permissionBazar: 'বাজার যোগ / সম্পাদনা / মুছে ফেলা',
    permissionEmployees: 'কর্মী তালিকা পরিচালনা', permissionMonths: 'মাস তৈরি / বন্ধ / চালু এবং অতিথির খাবারের মূল্য পরিবর্তন',
    permissionEmails: 'বিলের ইমেইল পাঠানো', permissionAudit: 'লগ রিপোর্ট দেখা', all: 'সব', filter: 'ফিল্টার করুন', reset: 'রিসেট',
    actor: 'ব্যবহারকারী', action: 'কাজ', entity: 'তথ্যের ধরন', target: 'কোন তথ্য', time: 'সময় (ঢাকা)', changes: 'পরিবর্তন',
    fromDate: 'শুরুর তারিখ', toDate: 'শেষের তারিখ', before: 'আগের তথ্য', after: 'পরের তথ্য', noLogs: 'এই ফিল্টারে কোনো কাজের রেকর্ড নেই।',
    auditPage: '{pages} পৃষ্ঠার মধ্যে {page} · মোট {total} রেকর্ড', previous: 'আগের পৃষ্ঠা', next: 'পরের পৃষ্ঠা',
    actionCreate: 'তৈরি / এন্ট্রি', actionUpdate: 'সম্পাদনা', actionDelete: 'মুছে ফেলা', actionClose: 'বন্ধ করা',
    actionReopen: 'আবার চালু', actionLogin: 'লগইন', actionLogout: 'লগআউট', actionSendEmails: 'ইমেইল পাঠানো',
    entityEmployee: 'কর্মী', entityMonth: 'মাসের হিসাব', entityMeal: 'খাবার', entityGuest: 'অতিথির খাবার / মূল্য',
    entityBazar: 'বাজার', entityRow: 'হিসাবের সারি', entityUser: 'ইউজার অ্যাকাউন্ট', entityRole: 'রোল', entitySession: 'লগইন সেশন',
    auditHelp: 'এই আপডেটের পর থেকে কাজের রেকর্ড সংরক্ষিত হবে। তারিখ ও সময় ঢাকার সময় অনুযায়ী দেখানো হচ্ছে।',
    permissionDenied: 'এই কাজ করার অনুমতি আপনার নেই।', adminOnly: 'শুধু অ্যাডমিন ইউজার ও রোল পরিচালনা করতে পারবেন।',
    loginThrottled: 'অনেকবার লগইন চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।',
  });

  let savedLanguage = null;
  try { savedLanguage = localStorage.getItem('lunchBillLanguage'); } catch (_) { /* storage unavailable */ }
  let language = savedLanguage === 'en' ? 'en' : 'bn';

  function t(key, values = {}) {
    let text = translations[language][key] ?? translations.en[key] ?? key;
    return String(text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
  }

  function applyStaticTranslations(root = document) {
    document.documentElement.lang = language;
    root.querySelectorAll('[data-i18n]').forEach((element) => { element.textContent = t(element.dataset.i18n); });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((element) => { element.placeholder = t(element.dataset.i18nPlaceholder); });
    root.querySelectorAll('[data-i18n-title]').forEach((element) => { element.title = t(element.dataset.i18nTitle); });
    root.querySelectorAll('[data-i18n-aria-label]').forEach((element) => { element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel)); });
    root.querySelectorAll('.language-switch').forEach((select) => {
      select.value = language;
      select.title = t('language');
      select.setAttribute('aria-label', t('language'));
      if (!select.dataset.i18nReady) {
        select.dataset.i18nReady = '1';
        select.addEventListener('change', () => setLanguage(select.value));
      }
    });
  }

  function setLanguage(nextLanguage) {
    const next = nextLanguage === 'en' ? 'en' : 'bn';
    if (next === language) return;
    language = next;
    try { localStorage.setItem('lunchBillLanguage', language); } catch (_) { /* storage unavailable */ }
    applyStaticTranslations();
    window.dispatchEvent(new CustomEvent('languagechange', { detail: { language } }));
  }

  function translateError(message) {
    const exact = {
      'You do not have permission for this action.': 'permissionDenied', 'Only admins can manage users and roles.': 'adminOnly', 'Only admins can access this section.': 'adminOnlyLabel',
      'Too many login attempts. Try again in a minute.': 'loginThrottled',
      'Not logged in': 'notLoggedIn', 'Wrong username or password': 'wrongLogin', 'Login failed': 'loginFailed', 'Request failed': 'requestFailed',
      'Name is required': 'nameRequired', 'Employee not found': 'employeeNotFound', 'Invalid year/month': 'invalidMonth',
      'No active employees. Add employees first (or run the seed).': 'noActiveEmployees', 'Sheet not found': 'sheetNotFound',
      'This month is closed. Reopen it to edit.': 'closedEditError', 'Row not found': 'rowNotFound', 'Invalid day': 'invalidDay',
      'Choose a valid date in this month.': 'invalidBazarDate', 'Add at least one item with a valid name and cost.': 'invalidBazarItems',
      'Bazar entry not found.': 'bazarNotFound', 'Bazar for this date already exists. Edit that entry instead.': 'duplicateBazar'
    };
    if (exact[message]) return t(exact[message]);
    if (/is still open\. Close it before starting/.test(message)) return t('monthStillOpen');
    if (/^A sheet for .+ already exists\.$/.test(message)) return t('monthAlreadyExists');
    if (/ is open\. Close it before reopening/.test(message)) return t('anotherMonthOpen');
    if (/SMTP is not configured/.test(message)) return t('mailConfigError');
    if (/Failed to fetch|fetch failed|NetworkError/i.test(message)) return t('networkError');
    return message || t('requestFailed');
  }

  window.LunchBillI18n = {
    t,
    setLanguage,
    getLanguage: () => language,
    hasTranslation: (key, targetLanguage = language) => translations[targetLanguage]?.[key] !== undefined,
    applyStaticTranslations,
    translateError,
  };
  applyStaticTranslations();
})();
