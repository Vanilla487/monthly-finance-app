import n26Logo from './assets/N26_idQBiV8Ehj_0.svg'
import apobankLogo from './assets/apobank.svg'
import rbsLogo from './assets/rbs.svg'

const BANKS = {
  n26: { logo: n26Logo, label: 'N26' },
  apobank: { logo: apobankLogo, label: 'apoBank' },
  rbs: { logo: rbsLogo, label: 'RBS' }
}

function BankLogo({ bankType, className = '' }) {
  const bank = BANKS[bankType]
  // Older accounts can belong to a bank that's no longer supported
  if (!bank) return <span className={`bank-badge bank-other ${className}`} aria-hidden="true">·</span>
  return (
    <span className={`bank-badge bank-${bankType} ${className}`}>
      <img src={bank.logo} alt={bank.label} className={`bank-logo bank-logo-${bankType}`} />
    </span>
  )
}

export default BankLogo
