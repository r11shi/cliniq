// Builds fictional sample lab reports for testing ClinIQ's report reader.
// Run: node docs/build/test-reports.js   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'testing');

const REPORTS = [
  { file: 'sample-report-A-healthy.pdf', id: 'A', title: 'Healthy adult (expected: mostly normal, routine care)',
    patient: ['Test Patient A', '28 years', 'Female'], bp: '112/74',
    rows: [
      ['Diabetes profile'],
      ['HbA1c (Glycated Haemoglobin)', '5.2', '%', '4.0 - 5.6'],
      ['Fasting Blood Sugar (FBS)', '88', 'mg/dL', '70 - 99'],
      ['Lipid profile'],
      ['Total Cholesterol', '168', 'mg/dL', '< 200'],
      ['HDL Cholesterol', '58', 'mg/dL', '> 40'],
      ['Triglycerides', '92', 'mg/dL', '< 150'],
      ['Kidney and liver'],
      ['Serum Creatinine', '0.78', 'mg/dL', '0.6 - 1.1'],
      ['Uric Acid', '4.1', 'mg/dL', '2.6 - 6.0'],
      ['SGPT (ALT)', '18', 'U/L', '7 - 55'],
      ['Complete blood count'],
      ['Haemoglobin', '13.2', 'g/dL', '12.0 - 15.5'],
      ['Total Leucocyte Count (TLC)', '6800', '/cumm', '4000 - 11000'],
      ['Eosinophils', '3', '%', '1 - 6'],
      ['Platelet Count', '2.6', 'lakhs/cumm', '1.5 - 4.5'],
    ] },
  { file: 'sample-report-B-diabetes-cholesterol.pdf', id: 'B', title: 'Diabetes range, high cholesterol, high BP (expected: see a doctor soon)',
    patient: ['Test Patient B', '52 years', 'Male'], bp: '148/94',
    rows: [
      ['Diabetes profile'],
      ['HbA1c (Glycated Haemoglobin)', '7.6', '%', '4.0 - 5.6'],
      ['Fasting Blood Sugar (FBS)', '148', 'mg/dL', '70 - 99'],
      ['Lipid profile'],
      ['Total Cholesterol', '232', 'mg/dL', '< 200'],
      ['HDL Cholesterol', '36', 'mg/dL', '> 40'],
      ['Triglycerides', '248', 'mg/dL', '< 150'],
      ['Kidney and liver'],
      ['Serum Creatinine', '1.02', 'mg/dL', '0.7 - 1.3'],
      ['Uric Acid', '6.8', 'mg/dL', '3.4 - 7.0'],
      ['SGPT (ALT)', '46', 'U/L', '7 - 55'],
      ['Complete blood count'],
      ['Haemoglobin', '14.6', 'g/dL', '13.0 - 17.0'],
      ['Total Leucocyte Count (TLC)', '8200', '/cumm', '4000 - 11000'],
      ['Eosinophils', '4', '%', '1 - 6'],
      ['Platelet Count', '2.4', 'lakhs/cumm', '1.5 - 4.5'],
    ] },
  { file: 'sample-report-C-kidney-anaemia.pdf', id: 'C', title: 'Older adult: prediabetes, high BP, low haemoglobin, high creatinine (expected: see a doctor soon)',
    patient: ['Test Patient C', '64 years', 'Male'], bp: '158/96',
    rows: [
      ['Diabetes profile'],
      ['HbA1c (Glycated Haemoglobin)', '6.1', '%', '4.0 - 5.6'],
      ['Fasting Blood Sugar (FBS)', '112', 'mg/dL', '70 - 99'],
      ['Lipid profile'],
      ['Total Cholesterol', '198', 'mg/dL', '< 200'],
      ['HDL Cholesterol', '40', 'mg/dL', '> 40'],
      ['Triglycerides', '170', 'mg/dL', '< 150'],
      ['Kidney and liver'],
      ['Serum Creatinine', '1.7', 'mg/dL', '0.7 - 1.3'],
      ['Uric Acid', '8.4', 'mg/dL', '3.4 - 7.0'],
      ['SGPT (ALT)', '30', 'U/L', '7 - 55'],
      ['Complete blood count'],
      ['Haemoglobin', '11.2', 'g/dL', '13.0 - 17.0'],
      ['Total Leucocyte Count (TLC)', '9600', '/cumm', '4000 - 11000'],
      ['Eosinophils', '5', '%', '1 - 6'],
      ['Platelet Count', '1.9', 'lakhs/cumm', '1.5 - 4.5'],
    ] },
  { file: 'sample-report-D-SI-units.pdf', id: 'D', title: 'International (SI) units: tests unit conversion (mmol/L, mmol/mol, µmol/L, g/L)',
    patient: ['Test Patient D', '45 years', 'Female'], bp: '134/86',
    rows: [
      ['Diabetes profile'],
      ['HbA1c (IFCC)', '58', 'mmol/mol', '20 - 42'],
      ['Fasting Glucose', '7.8', 'mmol/L', '3.9 - 5.5'],
      ['Lipid profile'],
      ['Total Cholesterol', '5.9', 'mmol/L', '< 5.2'],
      ['HDL Cholesterol', '1.0', 'mmol/L', '> 1.2'],
      ['Triglycerides', '2.3', 'mmol/L', '< 1.7'],
      ['Kidney'],
      ['Creatinine', '97', 'µmol/L', '45 - 90'],
      ['Uric Acid', '420', 'µmol/L', '150 - 360'],
      ['Complete blood count'],
      ['Haemoglobin', '135', 'g/L', '120 - 155'],
      ['WBC', '7.2', 'x10^3/µL', '4.0 - 11.0'],
      ['Platelet Count', '310', 'x10^3/µL', '150 - 450'],
    ] },
];

const html = (r) => `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 16mm 16mm 18mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #16231d; font-size: 11pt; }
  .banner { background: #FFF3CD; border: 1px solid #E8C766; color: #6B4E00; padding: 7px 10px; border-radius: 6px; font-size: 9.5pt; font-weight: bold; }
  h1 { font-size: 17pt; margin: 14px 0 2px; color: #0F7A55; }
  .sub { color: #5b6b63; font-size: 9.5pt; margin-bottom: 12px; }
  .pt { display: flex; gap: 30px; border-top: 1px solid #cfdcd5; border-bottom: 1px solid #cfdcd5; padding: 8px 0; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th { text-align: left; font-size: 9.5pt; color: #5b6b63; border-bottom: 1.5px solid #16231d; padding: 6px 4px; }
  td { padding: 6px 4px; border-bottom: 1px solid #e4ece8; }
  td.sec { font-weight: bold; color: #0F7A55; padding-top: 12px; border-bottom: none; }
  .foot { margin-top: 22px; font-size: 9pt; color: #5b6b63; }
</style></head><body>
<div class="banner">SAMPLE REPORT FOR SOFTWARE TESTING ONLY. Fictional lab, fictional patient. Not a real medical report.</div>
<h1>ClinIQ Test Lab (fictional)</h1>
<div class="sub">Sample ${r.id}: ${r.title}</div>
<div class="pt"><span><b>Name:</b> ${r.patient[0]}</span><span><b>Age:</b> ${r.patient[1]}</span><span><b>Sex:</b> ${r.patient[2]}</span><span><b>Sample date:</b> 10 Dec 2026</span></div>
<p style="margin:10px 0 0">Blood Pressure (clinic): ${r.bp} mmHg</p>
<table><thead><tr><th>Test</th><th>Result</th><th>Unit</th><th>Reference range</th></tr></thead><tbody>
${r.rows.map(x => x.length === 1 ? `<tr><td class="sec" colspan="4">${x[0]}</td></tr>` : `<tr><td>${x[0]}</td><td><b>${x[1]}</b></td><td>${x[2]}</td><td>${x[3]}</td></tr>`).join('\n')}
</tbody></table>
<div class="foot">Generated for testing the ClinIQ project. Values were chosen by hand to exercise the report reader, guideline checks and care levels.</div>
</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const r of REPORTS) { await p.setContent(html(r)); await p.pdf({ path: path.join(OUT, r.file), format: 'A4', printBackground: true }); console.log(r.file); }
  await b.close();
})();
