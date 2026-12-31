export default function CodeBoard({ code, selected, onSelect, disabled, lang }) {
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  return <aside className="lg-card rounded-xl p-4 min-w-0">
    <h2 className="font-semibold text-sm">{tr('Submitted code · whiteboard','सबमिट कोड · व्हाइटबोर्ड')}</h2>
    <p className="text-xs opacity-70 my-2">{tr('Read-only, identity-redacted snapshot. Select a line to reference it in your explanation.','केवल पढ़ने के लिए पहचान-संपादित कोड। स्पष्टीकरण के लिए पंक्ति चुनें।')}</p>
    <div className="code-editor lg-well overflow-auto max-h-[430px] rounded-lg py-2 font-mono text-xs">
      {(code || '').split('\n').map((line, i) => <button type="button" key={i} disabled={disabled} onClick={() => onSelect(selected === i+1 ? null : i+1)} aria-pressed={selected === i+1} className={'block text-left w-max min-w-full whitespace-pre px-2 py-1 '+(selected===i+1?'bg-[#eb5e28]/20':'hover:bg-current/5')}><span className="inline-block w-8 opacity-60">{i+1}</span>{line || ' '}</button>)}
    </div>
    {selected && <p className="text-xs mt-2 text-[#eb5e28]">{tr('Referenced line','संदर्भ पंक्ति')} {selected}</p>}
  </aside>;
}
