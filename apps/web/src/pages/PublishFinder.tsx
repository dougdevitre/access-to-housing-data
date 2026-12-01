import { useEffect, useMemo, useState } from 'react';
import {
  FINDER_SCRIPT,
  buildFinderHtml,
  parseCsv,
  sampleAffordableListings,
  toFinderListings,
  type DataRecord,
} from '@access-to-housing-data/core';
import { copyText, download } from '../util';
import { loadSavedProfile, sha256Base64 } from '../profile-store';

export function PublishFinder() {
  const [records, setRecords] = useState<DataRecord[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('Find affordable housing');
  const [org, setOrg] = useState('');
  const [contact, setContact] = useState('');
  const [useProfile, setUseProfile] = useState(true);
  const [hash, setHash] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const profile = useMemo(() => loadSavedProfile(), []);

  useEffect(() => {
    sha256Base64(FINDER_SCRIPT).then(setHash, () => setHash(undefined));
  }, []);

  const listings = useMemo(() => toFinderListings(records), [records]);
  const html = useMemo(
    () =>
      buildFinderHtml({
        title: title || 'Find affordable housing',
        organization: org || 'Your organization',
        contact: contact || undefined,
        listings,
        profile: useProfile ? profile : null,
        updated: new Date().toISOString().slice(0, 10),
        scriptHash: hash,
      }),
    [title, org, contact, listings, profile, useProfile, hash],
  );

  const missing = {
    rent: listings.filter((l) => l.monthlyCost == null).length,
    ami: listings.filter((l) => l.amiPercent == null).length,
    apply: listings.filter((l) => !l.applyUrl).length,
  };

  const load = async (f: File | undefined) => {
    if (!f) return;
    try {
      const text = await f.text();
      const rows = text.trimStart().startsWith('[') || text.trimStart().startsWith('{') ? JSON.parse(text) : parseCsv(text);
      const list = Array.isArray(rows) ? rows : Array.isArray(rows?.value) ? rows.value : [rows];
      if (!list.length) throw new Error('no rows found');
      setRecords(list as DataRecord[]);
      setFileName(f.name);
      setError(null);
    } catch (e) {
      setError(`Couldn't read ${f.name}: ${(e as Error).message}`);
    }
  };

  const embed = `<iframe src="https://YOUR-WEBSITE.org/affordable-housing-finder.html" title="${(title || 'Find affordable housing').replace(/"/g, '&quot;')}" style="width:100%;height:1000px;border:0" loading="lazy"></iframe>`;

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">1. Your homes</h2>
        <label className="drop">
          <input type="file" accept=".csv,.json" onChange={(e) => void load(e.target.files?.[0])} />
          <strong>Choose your affordable listings file</strong>
          <span className="muted small">the template from the Affordable housing kit, filled in (CSV or JSON)</span>
        </label>
        <button
          className="btn link"
          onClick={() => {
            setRecords(sampleAffordableListings());
            setFileName('sample homes (fictional)');
            setOrg((o) => o || 'Sample Housing Partners (fictional)');
          }}
        >
          Use sample homes
        </button>
        {fileName && (
          <p className="small">
            <strong>{listings.length}</strong> homes from {fileName}
          </p>
        )}
        {error && <div className="notice error small">{error}</div>}

        <h2 className="panel-title">2. Income limits</h2>
        {profile ? (
          <label className="check">
            <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
            Let people check if they may qualify ({profile.areaName || 'your area'}, {profile.year}
            {profile.source === 'estimate' ? ', estimated' : ''})
          </label>
        ) : (
          <p className="small">
            Optional: <a href="#/income">enter your area's income limits</a> so visitors can check whether they may qualify.
          </p>
        )}

        <h2 className="panel-title">3. Your details</h2>
        <label className="field">
          Page title
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          Organization name
          <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} placeholder="e.g. Your Housing Authority" />
        </label>
        <label className="field">
          Contact for questions (optional)
          <input type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="phone or email" />
        </label>

        <h2 className="panel-title">4. Publish</h2>
        <button className="btn primary block" disabled={!listings.length} onClick={() => download('affordable-housing-finder.html', html, 'text/html')}>
          Download your finder page
        </button>
        <ol className="steps small">
          <li>Upload the downloaded file to your website (for example, as a page or file in WordPress, Squarespace or your city's site).</li>
          <li>Link to it, or paste this embed code into a page:</li>
        </ol>
        <textarea readOnly rows={4} value={embed} aria-label="Embed code" />
        <button
          className="btn block"
          onClick={async () => {
            setCopied(await copyText(embed));
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? 'Copied' : 'Copy embed code'}
        </button>
        <p className="small muted">Replace YOUR-WEBSITE.org with where you uploaded the file. To update listings, make a new file and upload it again.</p>
      </aside>

      <section className="panel output">
        {!listings.length ? (
          <div className="empty">
            <h2>Preview your finder</h2>
            <p className="muted">Choose your listings file, or click "Use sample homes", to see what residents will see.</p>
          </div>
        ) : (
          <>
            <div className="output-head">
              <strong>Preview</strong>
              <span className="small muted">This is exactly what visitors will see.</span>
            </div>
            {(missing.rent > 0 || missing.ami > 0 || missing.apply > 0) && (
              <div className="notice warn small">
                Some homes are missing details residents rely on:
                {missing.rent > 0 && ` ${missing.rent} without rent or price;`}
                {missing.ami > 0 && ` ${missing.ami} without an income limit;`}
                {missing.apply > 0 && ` ${missing.apply} without a "how to apply" link.`} You can fix these with <a href="#/validate">Check a file</a>.
              </div>
            )}
            <iframe className="finder-preview" title="Finder preview" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcDoc={html} />
          </>
        )}
      </section>
    </div>
  );
}
