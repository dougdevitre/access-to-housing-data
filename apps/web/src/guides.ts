/** Plain-language help for each tool. Written for someone who has never seen a data file. */

export type ToolId =
  | 'publish'
  | 'affordable'
  | 'finder'
  | 'income'
  | 'costs'
  | 'listing'
  | 'fair-housing'
  | 'study'
  | 'validate'
  | 'map'
  | 'explore'
  | 'changes'
  | 'mock'
  | 'codegen';

export interface Guide {
  id: ToolId;
  /** Short tab label. */
  tab: string;
  /** Card title on the home page. */
  title: string;
  /** One sentence: what problem it solves. */
  oneLiner: string;
  who: string;
  steps: string[];
  youGet: string;
  example?: string;
  words?: Array<[string, string]>;
  /** Extra search words for "What do you want to do?". */
  keywords?: string;
}

export const AUDIENCES: Array<{ title: string; blurb: string; tools: ToolId[] }> = [
  {
    title: 'Writing or reviewing a listing',
    blurb: 'For agents, brokers, assistants and anyone who writes property ads.',
    tools: ['listing', 'fair-housing', 'study'],
  },
  {
    title: 'Affordable housing and community development',
    blurb: 'For housing authorities, nonprofits, CDCs, land banks and housing counselors.',
    tools: ['publish', 'finder', 'income', 'costs', 'affordable'],
  },
  {
    title: 'Cleaning up a spreadsheet of listings',
    blurb: 'For MLS staff, office admins and anyone moving data between systems.',
    tools: ['validate', 'map', 'explore', 'changes'],
  },
  {
    title: 'Building software',
    blurb: 'For developers and tech teams building real estate apps.',
    tools: ['mock', 'codegen'],
  },
];

export const GUIDES: Record<ToolId, Guide> = {
  publish: {
    id: 'publish',
    tab: 'Publish affordable homes (guided)',
    title: 'Publish affordable homes, step by step',
    oneLiner: 'The guided way to go from a spreadsheet of affordable homes to a searchable page on your website, in four steps.',
    who: 'Housing authorities, nonprofits, CDCs and cities publishing available affordable homes.',
    steps: [
      'Add your homes: upload your spreadsheet (Excel or CSV), start from the template, or add homes one at a time.',
      'Fix problems: apply suggested fixes with one click, or edit values right on the page.',
      'Add your area’s income limits so residents can check if they may qualify (optional).',
      'Publish: preview your finder page, then download it and put it on your website.',
    ],
    youGet: 'A finished, checked finder page and a corrected copy of your spreadsheet. Your progress is saved in this browser.',
    keywords: 'wizard guided start publish affordable homes units website steps',
  },
  finder: {
    id: 'finder',
    keywords: 'website embed page search list residents vouchers',
    tab: 'Publish a finder',
    title: 'Publish an affordable housing finder',
    oneLiner: 'Turn your affordable listings spreadsheet into a searchable page for your website, where residents can filter by rent, bedrooms, vouchers and accessibility, and check if they may qualify.',
    who: 'Housing authorities, nonprofits, CDCs and cities that want residents to find available affordable homes.',
    steps: [
      'Choose your filled-in listings file from the Affordable housing kit, or click "Use sample homes" to try it.',
      'Optional: enter your area’s income limits first (on the Income limits page) so residents can check if they may qualify.',
      'Add your organization name and a contact, then check the preview.',
      'Click "Download your finder page", upload the file to your website, and link to it or embed it.',
    ],
    youGet: 'A single web page you own and host. It needs no accounts or server, makes no outside requests, and works on phones. Anything residents type stays on their own device.',
    words: [['Embed', 'Showing one web page inside another. Paste the embed code into a page on your site.']],
  },
  income: {
    id: 'income',
    keywords: 'ami area median income limits rent limits hud lihtc eligibility qualify household',
    tab: 'Income limits',
    title: 'Income and rent limits',
    oneLiner: 'Turn your area’s HUD income limits into clear tables (income limits by household size and maximum rents by apartment size) and check where a household falls.',
    who: 'Housing counselors, property managers, caseworkers and anyone setting or checking affordable rents.',
    steps: [
      'Copy the 50% (Very Low-Income) row from HUD’s income limits table for your area. That’s all you need.',
      'See the income limits for 30%, 50%, 60% and 80% AMI, and the maximum rents for studios through 4 bedrooms.',
      'Enter a household’s size and income to see which homes they may qualify for.',
      'Click "Save for the finder" so your published finder can do the same check for residents.',
    ],
    youGet: 'Ready-to-share tables (download as CSV) and a quick eligibility check. Results are estimates; programs may publish their own limits.',
    words: [
      ['AMI', 'Area Median Income: the middle income for your area, by household size, set yearly by HUD.'],
      ['Utility allowance', 'An amount for tenant-paid utilities that is subtracted from the maximum rent.'],
    ],
  },
  affordable: {
    id: 'affordable',
    keywords: 'template fields income restricted program lihtc home section 8 waitlist',
    tab: 'Affordable housing kit',
    title: 'Affordable housing kit',
    oneLiner: 'Publish income-restricted and subsidized homes in one standard format that websites, MLSs and partners can all use.',
    who: 'Housing authorities, affordable housing developers and managers, nonprofits, CDCs and housing counselors.',
    steps: [
      'For one home, open "Write a listing" with the affordable-home switch on.',
      'For many homes, download the spreadsheet template, fill it in, then upload it to "Check a file".',
      'Fix anything flagged, such as a missing income limit or affordability that ends soon.',
      'Share the finished file with partners, or post it on your website.',
    ],
    youGet: 'Clean, consistent affordable housing data, with checks for income limits, voucher rules and expiring affordability.',
    words: [
      ['AMI (Area Median Income)', 'The middle income for your area, set each year by HUD. "60% AMI" means a household can earn up to 60% of that amount.'],
      ['Housing Choice Voucher', 'Federal rental help (often called Section 8). The household pays about 30% of income and the voucher pays the rest, up to a limit.'],
      ['LIHTC', 'Low-Income Housing Tax Credit: the largest federal program for building affordable rentals.'],
    ],
  },
  costs: {
    id: 'costs',
    keywords: 'calculator affordability mortgage rent budget cost burden payment',
    tab: 'Monthly cost calculator',
    title: 'Monthly cost calculator',
    oneLiner: 'See what a home really costs each month (rent or mortgage plus utilities, taxes and fees) and whether it fits a household’s income.',
    who: 'Renters, first-time buyers, housing counselors and caseworkers.',
    steps: [
      'Choose Renting or Buying.',
      'Enter the rent or price, plus utilities and any HOA fee. For buying, add taxes and insurance.',
      'Enter the household’s yearly income before taxes.',
      'Read the result: under 30% of income is the common guideline for "affordable".',
    ],
    youGet: 'A monthly total, the share of income it takes, and the most the household can spend while staying at 30%.',
    example: 'Tip: In "Write a listing", click "Estimate the monthly cost" to bring that listing’s numbers here.',
    words: [
      ['Cost-burdened', 'Spending more than 30% of income on housing. Over 50% is "severely cost-burdened".'],
    ],
  },
  listing: {
    id: 'listing',
    keywords: 'form create listing write enter property',
    tab: 'Write a listing',
    title: 'Write a listing',
    oneLiner: 'Fill in a property listing step by step, with the right choices for each box, and see what is still missing.',
    who: 'Agents, assistants and new licensees entering a listing.',
    steps: [
      'Pick the property type (for example, Residential or Land). The form only shows boxes that apply.',
      'Fill in the key fields first: price, address, bedrooms, bathrooms, size and a description.',
      'Watch the score on the right. It tells you what is missing and flags mistakes as you type.',
      'Click "Download listing" to save your work. Nothing is saved on our side.',
    ],
    youGet: 'A complete, error-free listing in the standard format MLS systems use, plus a Fair Housing check on your description.',
    example: 'Not sure where to start? Click "Fill with sample data" to see a finished example.',
  },
  'fair-housing': {
    id: 'fair-housing',
    keywords: 'discrimination ad advertising remarks words section 8 vouchers check',
    tab: 'Fair Housing check',
    title: 'Fair Housing check',
    oneLiner: 'Paste a listing description or ad and see any words that could suggest you prefer, or exclude, certain kinds of people.',
    who: 'Anyone who writes property ads, listing remarks or social posts about a home.',
    steps: [
      'Paste your listing description, ad or social post into the box.',
      'Read the highlighted words. Red means "likely a problem". Yellow means "worth a second look".',
      'Use the suggestion next to each one to reword it. Describe the home, not who should live there.',
    ],
    youGet: 'A highlighted copy of your text, the reason each phrase was flagged, and a suggested fix.',
    example: 'Example: "Adults only, perfect for a couple" gets flagged. "Two-bedroom with a quiet patio" does not.',
    words: [
      ['Fair Housing Act', 'A U.S. law that makes it illegal to discriminate in housing based on race, color, religion, sex, disability, family status or national origin.'],
      ['Steering', 'Nudging buyers toward or away from a neighborhood based on who lives there.'],
    ],
  },
  study: {
    id: 'study',
    keywords: 'quiz learn training practice test',
    tab: 'Practice quiz',
    title: 'Practice quiz',
    oneLiner: 'Quick multiple-choice questions to learn the standard names for listing information.',
    who: 'New agents, MLS staff in training and anyone preparing for data-standards work.',
    steps: [
      'Choose which topics to practice, or leave the defaults.',
      'Answer each question. You will see right away whether you got it, and why.',
      'Click "New quiz" for a fresh set of questions.',
    ],
    youGet: 'Practice with instant feedback. This is a study aid, not an official exam.',
  },
  validate: {
    id: 'validate',
    keywords: 'errors mistakes check spreadsheet excel csv validate fix import',
    tab: 'Check a file',
    title: 'Check a listings file',
    oneLiner: 'Upload a spreadsheet of listings and find typos, wrong formats and missing information before it causes problems.',
    who: 'MLS staff, office admins and anyone sending listing data to another system.',
    steps: [
      'Choose what the file contains. For homes for sale, leave it on "Property".',
      'Drag in your file (a CSV saved from Excel or Google Sheets works), or click "Try a sample".',
      'Fix the problems in the list. Each one shows the row, the column, what is wrong and a suggested fix.',
      'Check the score for each listing to see which ones are missing important details.',
    ],
    youGet: 'A list of every problem with a suggested fix, and a 0–100 completeness score for each listing. Your file never leaves your computer.',
    words: [
      ['CSV', 'A simple spreadsheet file. In Excel or Google Sheets, choose File → Save as / Download → CSV.'],
      ['Must fix / Should fix / FYI', '"Must fix" will likely break the import (like "$450k" in a price column). "Should fix" usually still works but may cause problems elsewhere. "FYI" is just a heads-up.'],
    ],
  },
  map: {
    id: 'map',
    keywords: 'columns rename convert mapping export mls crm migrate',
    tab: 'Match my columns',
    title: 'Match my columns',
    oneLiner: 'Your spreadsheet says "Beds" and "Zip". The standard says "BedroomsTotal" and "PostalCode". This tool matches them up for you.',
    who: 'Anyone moving listings from one system to another, or preparing a spreadsheet for an MLS or website.',
    steps: [
      'Upload a spreadsheet export from your MLS, CRM or website (CSV), or click "Try a sample export".',
      'Review the suggested match for each of your columns. Change any that look wrong using the dropdown.',
      'Download the converted file, now using standard column names.',
    ],
    youGet: 'A copy of your data with standard column names, ready to import elsewhere, plus a mapping file you can reuse next time.',
  },
  explore: {
    id: 'explore',
    keywords: 'dictionary definition field meaning lookup reso',
    tab: 'Look up a field',
    title: 'Look up a field',
    oneLiner: 'A searchable dictionary of every piece of listing information: what it means, what format it takes and which choices are allowed.',
    who: 'Anyone who sees an unfamiliar field name and wants to know what it is.',
    steps: [
      'Pick a category on the left. "Property" covers listings; "Member" covers agents; "Office" covers brokerages.',
      'Type in the search box, for example "bedroom" or "price".',
      'Click a field to read its plain definition and the list of allowed choices. Use the language menu (top right) for French or Spanish.',
    ],
    youGet: 'Clear definitions you can share. Each field has its own link you can copy from your browser.',
    words: [
      ['Field', 'One piece of information, like List Price or Year Built.'],
      ['Allowed values', 'The approved choices for a field, such as "Active" or "Pending" for listing status.'],
    ],
  },
  changes: {
    id: 'changes',
    keywords: 'version changelog updates new fields',
    tab: "What's changed",
    title: "What's changed in the standard",
    oneLiner: 'See which listing fields and choices were added or updated in the latest version of the data standard, and when.',
    who: 'MLS staff and tech teams planning updates.',
    steps: [
      'Use the filters to narrow by category (for example, Property) or by year.',
      'Read the list for what changed. Follow "proposal" links for the full background.',
      'Click "Export CSV" to share the list with your team.',
    ],
    youGet: 'A clear, filterable change list you can share with your team.',
  },
  mock: {
    id: 'mock',
    keywords: 'fake sample test data demo',
    tab: 'Sample data',
    title: 'Make sample data',
    oneLiner: 'Create realistic but completely fake listings, agents and offices for testing, demos and training.',
    who: 'Developers, trainers and anyone who needs example data without using real people or homes.',
    steps: [
      'Choose what to create (for example, Property for listings) and how many.',
      'Click "Generate" and preview the results.',
      'Download as CSV (opens in Excel or Google Sheets) or JSON (for software).',
    ],
    youGet: 'A file of fake but properly formatted records. Names, emails, phone numbers and places are all made up.',
    words: [['JSON', 'A file format software uses. If you are not a developer, choose CSV instead.']],
  },
  codegen: {
    id: 'codegen',
    keywords: 'developer typescript sql api openapi dynamodb code',
    tab: 'Code for developers',
    title: 'Code for developers',
    oneLiner: 'Generate ready-to-use code and database definitions that match the standard, so developers do not have to type 700+ fields by hand.',
    who: 'Software developers. If you are not one, you can skip this tool.',
    steps: [
      'Choose an output format (TypeScript, Zod, PostgreSQL, DynamoDB or OpenAPI).',
      'Tick the categories you need. "Property only" is a good start.',
      'Click "Copy" or "Download" and add it to your project.',
    ],
    youGet: 'Code that matches the standard exactly, regenerated in seconds whenever the standard changes.',
  },
};

export const GLOSSARY: Array<[string, string]> = [
  ['RESO Data Dictionary', 'The shared rulebook for how real estate systems name and format listing information, so different systems can exchange data.'],
  ['MLS', 'Multiple Listing Service: the database agents use to share homes for sale.'],
  ['Field', 'One piece of information about a listing, like price or number of bedrooms.'],
  ['Allowed values', 'The approved choices for a field, like "Active", "Pending" or "Closed" for a listing’s status.'],
  ['CSV', 'A plain spreadsheet file that Excel and Google Sheets can open and save.'],
  ['JSON', 'A file format used by software. Choose CSV if you plan to open the file in a spreadsheet.'],
  ['Sample (mock) data', 'Made-up records used for practice and testing. No real people or homes.'],
];

/** Menus in the top bar. */
export const NAV_GROUPS: Array<{ id: string; en: string; es: string; tools: ToolId[] }> = [
  { id: 'listings', en: 'Listings & ads', es: 'Anuncios', tools: ['listing', 'fair-housing', 'study'] },
  { id: 'affordable', en: 'Affordable housing', es: 'Vivienda asequible', tools: ['publish', 'finder', 'income', 'costs', 'affordable'] },
  { id: 'data', en: 'Data files', es: 'Archivos de datos', tools: ['validate', 'map', 'explore', 'changes'] },
  { id: 'dev', en: 'Developers', es: 'Desarrolladores', tools: ['mock', 'codegen'] },
];
