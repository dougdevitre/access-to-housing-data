/** Plain-language help for each tool. Written for someone who has never seen a data file. */

export type ToolId =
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
}

export const AUDIENCES: Array<{ title: string; blurb: string; tools: ToolId[] }> = [
  {
    title: 'Writing or reviewing a listing',
    blurb: 'For agents, brokers, assistants and anyone who writes property ads.',
    tools: ['listing', 'fair-housing', 'study'],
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
  listing: {
    id: 'listing',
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
