import { useState } from 'react'
import { TERRAIN_LABELS } from '../game/terrain'
import { RESOURCES, bundleSize, listBundle } from '../game/trade'
import type { Bundle, Resource } from '../game/trade'
import type { PlayerId, Terrain, TableAnswer, TableOffer } from '../game/types'

/** Most of one resource you can ask for */
const MOST_OF_ONE = 9

export interface TableTrade {
  /** The offer on the table, if there is one */
  offer: TableOffer | null
  /** Everyone else at the table, with their answers so far */
  answers: { id: PlayerId; name: string; answer: TableAnswer | null }[]
  /** The computer players are still thinking */
  considering?: boolean
  /** Why no offer can be made right now */
  blocked?: string | null
  onOffer: (give: Bundle, get: Bundle) => void
  onTradeWith: (id: PlayerId) => void
  onTakeBack: () => void
}

function Stepper({ label, resource, value, max, onChange }: {
  label: 'Give' | 'Get'
  resource: Resource
  value: number
  max: number
  onChange: (value: number) => void
}) {
  const name = TERRAIN_LABELS[resource]
  return (
    <div className={`trade-stepper trade-stepper--${label.toLowerCase()} ${value > 0 ? 'trade-stepper--on' : ''}`.trim()}>
      <button type="button" aria-label={`${label} one ${name} less`} disabled={value <= 0} onClick={() => onChange(value - 1)}>−</button>
      <span aria-live="polite" aria-label={`${label} ${value} ${name}`}>{value}</span>
      <button type="button" aria-label={`${label} one ${name} more`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}

/** Where the player whose turn it is offers any mix of cards for any other mix, and picks who to trade with */
export function TradeMarket({ resources, trade }: { resources: Record<Terrain, number>; trade: TableTrade }) {
  const [draftGive, setGive] = useState<Bundle>({})
  const [get, setGet] = useState<Bundle>({})
  const { offer, answers, considering, blocked } = trade

  if (considering) {
    return <Frame><p className="trade-note"><em>The table is reviewing your offer...</em></p></Frame>
  }

  if (offer) {
    const everyoneSaidNo = answers.every(a => a.answer && !a.answer.yes)
    const someoneSaidYes = answers.some(a => a.answer?.yes)
    return (
      <Frame>
        <p className="trade-summary">You offered <strong>{listBundle(offer.give)}</strong> for <strong>{listBundle(offer.get)}</strong>.</p>
        <ul className="trade-answers">
          {answers.map(({ id, name, answer }) => (
            <li key={id}>
              <span aria-hidden="true" className={`trade-mark ${answer ? (answer.yes ? 'trade-mark--yes' : 'trade-mark--no') : ''}`.trim()}>
                {answer ? (answer.yes ? '✓' : '✗') : '…'}
              </span>
              <span className="trade-answer-text">
                <strong>{name}</strong>
                {answer?.yes ? ' says yes' : <span className="trade-note"> {answer ? (answer.message ?? 'says no') : 'is deciding'}</span>}
              </span>
              {answer?.yes && (
                <button type="button" className="trade-btn trade-btn--main" aria-label={`Trade with ${name}`} onClick={() => trade.onTradeWith(id)}>Trade</button>
              )}
            </li>
          ))}
        </ul>
        {someoneSaidYes && <p className="trade-note">Pick who to trade with.</p>}
        {everyoneSaidNo && <p className="trade-note">Nobody wants this trade. Try giving more or asking for less.</p>}
        <button type="button" className="trade-btn" onClick={trade.onTakeBack}>{everyoneSaidNo ? 'Change offer' : 'Take it back'}</button>
      </Frame>
    )
  }

  // Never more than the hand holds, also after a trade with the bank in between
  const give: Bundle = {}
  for (const r of RESOURCES) give[r] = Math.min(draftGive[r] ?? 0, resources[r] || 0)
  const ready = bundleSize(give) > 0 && bundleSize(get) > 0
  const hint = blocked ?? (ready ? null : bundleSize(give) > 0 ? 'Now pick what you want.' : bundleSize(get) > 0 ? 'Now pick what you give.' : 'Pick how many you give and get.')

  return (
    <Frame>
      <div className="trade-heads" aria-hidden="true"><span>You give</span><span>You get</span></div>
      {RESOURCES.map(r => (
        <div key={r} className="trade-row" role="group" aria-label={TERRAIN_LABELS[r]}>
          <div className="trade-name">
            <img src={`/${r}-icon.png`} alt="" />
            <span>{TERRAIN_LABELS[r]}</span>
            <span className="trade-have">have {resources[r] || 0}</span>
          </div>
          <Stepper label="Give" resource={r} value={give[r] ?? 0} max={get[r] ? 0 : resources[r] || 0} onChange={n => setGive({ ...give, [r]: n })} />
          <Stepper label="Get" resource={r} value={get[r] ?? 0} max={give[r] ? 0 : MOST_OF_ONE} onChange={n => setGet({ ...get, [r]: n })} />
        </div>
      ))}
      <p className="trade-summary" aria-live="polite">
        {ready && !blocked ? <>Give <strong>{listBundle(give)}</strong> for <strong>{listBundle(get)}</strong></> : <span className="trade-note">{hint}</span>}
      </p>
      <button type="button" className="trade-btn trade-btn--main" disabled={!ready || !!blocked} onClick={() => trade.onOffer(give, get)}>Offer to Table</button>
    </Frame>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="trade-market">
      <div className="trade-title">Trade Market</div>
      <p className="trade-note">Offer any mix of cards. You pick who to trade with.</p>
      {children}
    </div>
  )
}

/** What everyone else in an online game sees while an offer waits for their answer */
export function TradeOfferCard({ from, offer, answer, canAccept, onAnswer }: {
  from: string
  offer: TableOffer
  answer: TableAnswer | null
  canAccept: boolean
  onAnswer: (yes: boolean) => void
}) {
  if (answer && !answer.yes) return null
  return (
    <div className="trade-offer-card" role="dialog" aria-label={`Trade offer from ${from}`}>
      <p className="trade-summary"><strong>{from}</strong> gives you <strong>{listBundle(offer.give)}</strong> for <strong>{listBundle(offer.get)}</strong>.</p>
      {answer ? (
        <p className="trade-note">You said yes. {from} picks who to trade with.</p>
      ) : (
        <>
          {!canAccept && <p className="trade-note">You don&apos;t have those cards.</p>}
          <div className="trade-offer-buttons">
            <button type="button" className="trade-btn trade-btn--main" disabled={!canAccept} onClick={() => onAnswer(true)}>Accept</button>
            <button type="button" className="trade-btn" onClick={() => onAnswer(false)}>No thanks</button>
          </div>
        </>
      )}
    </div>
  )
}
