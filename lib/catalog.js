/** @typedef {{title:string,group:string,path:string,keywords:string,status:'available'|'empty',tool?:string}} Destination */
/** @type {Destination[]} */
export const catalog = [];
const add = (group, title, path, keywords, tool, status = 'available') =>
  catalog.push({ group, title, path, keywords, tool, status });
for (const [title, path, keys] of [
  ['PhD Admissions', 'phd-admissions/', 'doctoral programmes'],
  ['Research Projects', 'research-projects/', 'research jobs and fellowships'],
  ['Junior Research Fellowships', 'search?q=JRF', 'JRF opportunities'],
  [
    'State Government Jobs',
    'state-government-jobs/',
    'state and UT recruitment',
  ],
  [
    'Central Government Jobs',
    'central-government-jobs/',
    'national recruitment',
  ],
  ['Entrance Exams', 'exams/', 'exam dates and updates'],
  ['Admit Cards', 'admit-cards/', 'hall tickets'],
  ['Merit Lists', 'merit-lists/', 'results and selection lists'],
])
  add('Academic & career opportunities', title, '/' + path, keys);
add(
  'Exam preparation',
  'Previous Year Question Papers',
  '/explore/pyq/',
  'PYQ and verified cutoff notices by exam, subject, language and year',
  'pyq',
  'empty',
);
for (const [id, title, hint] of [
  [
    'resize',
    'Resize & compress',
    'Batch, KB limits, DPI and format conversion',
  ],
  ['crop', 'Crop & adjust', 'Drag edges, rotate, mirror or make a circle'],
  ['passport', 'Application photo', 'Passport dimensions, name and date'],
  ['signature', 'Resize a signature', 'Set the size and check the file limit'],
  ['join', 'Join images', 'Combine a photo and signature or make a strip'],
  ['ocr', 'Image to text (OCR)', 'Recognise printed English locally; review editable text'],
  ['background', 'Replace solid background', 'Remove edge-connected solid colour or replace it; not AI cutout'],
  ['split', 'Split an image', 'Divide a picture into equal tiles'],
])
  add('Image tools', title, '/explore/' + id + '/', hint, id);
for (const [id, title, hint] of [
  ['images-pdf', 'Images to PDF', 'Arrange photos on A4 or Letter pages'],
  [
    'merge',
    'Merge & organise PDF',
    'Combine PDFs and images, rotate or delete pages',
  ],
  ['extract', 'Split PDF', 'Extract pages by number or save separately'],
  ['pdf-images', 'PDF to images', 'Export selected pages as JPEG'],
  ['compress', 'Compress PDF', 'Check a size limit and compare output quality'],
  ['mark', 'Mark a PDF', 'Page numbers, text and visual signatures'],
  ['redact', 'Permanently redact PDF areas', 'Create a new image-only PDF with selected areas permanently removed'],
])
  add('PDF tools', title, '/explore/' + id + '/', hint, id);
export const explorePaths = [
  '/explore/',
  ...catalog.filter((c) => c.tool).map((c) => c.path),
];
