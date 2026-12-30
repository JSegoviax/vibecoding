import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CookieChoiceButton, useCookieChoice } from '../components/CookieChoice'
import { SITE_NAME } from '../config/games'
import { PRIVACY_CONTACT, PRIVACY_DATE } from '../config/privacy'

const h2 = { margin: '0 0 12px', fontSize: 20, fontWeight: 'bold', color: 'var(--ink)' }
const text = { margin: '0 0 12px', lineHeight: 1.6, color: 'var(--ink)' }
const list = { margin: 0, paddingLeft: 20, lineHeight: 1.7, color: 'var(--ink)' }
const link = { color: '#8a3318' }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 28 }}>
      <h2 style={h2}>{title}</h2>
      {children}
    </section>
  )
}

/** Every line here describes something the site really does. When that changes, change this page too. */
export function PrivacyPage() {
  const { on } = useCookieChoice()

  // Arriving from a link at the bottom of another page would otherwise start at the bottom
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div
      className="parchment-page"
      style={{ minHeight: '100vh', background: 'var(--parchment-bg)', color: 'var(--ink)', padding: 24, paddingTop: 80 }}
    >
      <main className="paper-section" style={{ margin: '0 auto', maxWidth: 720 }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 'bold' }}>Privacy</h1>
        <p style={{ ...text, marginBottom: 24, fontSize: 15 }}>In effect since {PRIVACY_DATE.label}</p>

        <Section title="The short version">
          <ul style={list}>
            <li>You don’t need an account, and we never ask for your email. There are no ads, and we don’t sell your information.</li>
            <li>If you type a name in an online game, other people can see it. Use a made-up one.</li>
            <li>Google Analytics counts visits. In Europe and the UK we ask you first, and anyone can turn it off.</li>
            <li>Solo games, streaks and badges stay in your browser.</li>
          </ul>
        </Section>

        <Section title="What the site collects">
          <p style={text}>
            <strong>The name you type in an online game.</strong> It’s optional. In Omenstead, anyone can see it in the
            public list of games and search that list by the name of whoever set up the game. In Dicemarch, anyone with
            the link to your match can see it.
          </p>
          <p style={text}>
            <strong>Your online games.</strong> We save the moves, who sits in which seat, and when people joined.
            Dicemarch also saves when each player was last there, so the others know whether to wait. A solo game is
            never sent to us.
          </p>
          <p style={text}>
            <strong>Visit counts.</strong> Google Analytics shows us how many people visit and what they play. In the
            European Economic Area, the UK and Switzerland it runs only if you say yes. Anywhere else it runs until you{' '}
            <CookieChoiceButton>turn it off</CookieChoiceButton>. We tell where you are by the country your IP address
            points to, and if we can’t tell, we ask.
          </p>
          <p style={text}>
            When it’s on, it sets two cookies, _ga and one that starts with _ga_, to tell visits apart. They last up to
            six months after your latest visit. Google gets the address of each page you open, including the link to an
            online game, the page that sent you here, your type of browser and device, your rough location, and things
            you do in a game, like starting, rolling and winning. It doesn’t get the name you type. Your IP address reaches Google too, and Google says that Analytics doesn’t log or store it. We’ve
            turned off its advertising features. Read{' '}
            <a href="https://policies.google.com/technologies/partner-sites" style={link}>
              how Google uses information from sites that use its services
            </a>
            .
          </p>
          <p style={text}>
            <strong>Technical records.</strong> The companies that run the site’s servers get your IP address, your
            type of browser and what it asked for each time it loads a page or an online game. They need that to answer
            it, and to keep the site working and safe.
          </p>
        </Section>

        <Section title="What stays in your browser">
          <p style={text}>
            Solo games, streaks, badges, settings, the last name you typed in Dicemarch, your seats in online games and
            your answer about cookies are saved in your own browser. We can’t see that list. Clearing this site’s data
            in your browser erases it, and also gives up your seats in online games.
          </p>
        </Section>

        <Section title="Who gets it">
          <ul style={list}>
            <li><strong>Other people:</strong> the name you type and the games you play online, as described above.</li>
            <li><strong>Vercel:</strong> runs the site’s servers.</li>
            <li><strong>Supabase:</strong> runs the database for online games.</li>
            <li><strong>Google:</strong> counts visits when Analytics is on.</li>
          </ul>
          <p style={{ ...text, marginTop: 12 }}>
            We’d also hand over information if the law required it. These companies may handle it in the United States
            and other countries. We don’t sell it, and we don’t share it for advertising.
          </p>
        </Section>

        <Section title="How long it’s kept">
          <ul style={list}>
            <li>
              <strong>Dicemarch matches:</strong> until two weeks after the last move, or two days if the match never
              started. They’re deleted the next time anyone sets up a match after that.
            </li>
            <li>
              <strong>Omenstead online games:</strong> until we delete them. They don’t expire by themselves yet, so
              ask us if you want yours gone sooner.
            </li>
            <li>
              <strong>Visit details at Google:</strong> up to 14 months. Totals that don’t point to anyone stay longer.
            </li>
          </ul>
        </Section>

        <Section title="Your choices">
          <p style={text}>
            <strong>Cookies:</strong> Google Analytics is {on ? 'on' : 'off'} in this browser right now.
            You can change that any time: <CookieChoiceButton>change my cookie choice</CookieChoiceButton>. Saying no
            also deletes its cookies. If we asked you first, we ask again after six months. Otherwise your no stays
            until you change it or clear this site’s data.
          </p>
          <p style={text}>
            <strong>Your name and games:</strong> leave the name blank or make one up. To see, change or delete
            something you typed, write to us with the link to the game. We have no accounts, so the link is how we find
            it.
          </p>
          <p style={text}>
            <strong>Do Not Track:</strong> the site doesn’t respond to that browser setting, so use the cookie choice
            instead. When Analytics is on, Google may also get information about you from other sites that use its
            services.
          </p>
        </Section>

        <Section title="Children">
          <p style={text}>
            {SITE_NAME} isn’t aimed at children under 13, and we don’t knowingly collect personal information from
            them. If your child typed a real name in a game, write to us and we’ll delete it.
          </p>
        </Section>

        <Section title="If you’re in Europe or the UK">
          <p style={text}>
            We use Analytics only with your consent, and you can take that back any time. We keep online games and
            technical records because we need them to run the games you ask to play and to keep the site safe. You can
            ask for a copy of your information, ask us to fix or delete it, or object to how we use it. You can also
            complain to the data protection authority where you live.
          </p>
        </Section>

        <Section title="When this page changes">
          <p style={text}>
            We’ll put the new date at the top. If the change matters to you, we’ll also list it under{' '}
            <Link to="/changelog" style={link}>What’s new</Link>.
          </p>
        </Section>

        <Section title="Contact">
          <p style={text}>
            {SITE_NAME} is an independent site for free board games. Write to{' '}
            <a href={`mailto:${PRIVACY_CONTACT}`} style={link}>{PRIVACY_CONTACT}</a> about anything on this page.
          </p>
        </Section>
      </main>
    </div>
  )
}
