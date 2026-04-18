import { useState } from 'react'

type AuthStep = 'registration' | 'phone' | 'otp'

interface AuthFlowProps {
  onSuccess: (sessionId: string, studentName: string, regNo: string) => void
  apiBase: string
}

export default function AuthFlow({ onSuccess, apiBase }: AuthFlowProps) {
  const [step, setStep] = useState<AuthStep>('registration')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [useOtp, setUseOtp] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [maskedPhone, setMaskedPhone] = useState('')
  const [demoOtp, setDemoOtp] = useState<string | null>(null)
  const [studentName, setStudentName] = useState('')

  const handleVerifySuccess = (data: { sessionId: string; studentName?: string; registrationNumber?: string }) => {
    onSuccess(
      data.sessionId,
      data.studentName || studentName || 'Student',
      data.registrationNumber || registrationNumber
    )
  }

  const verifyRegistration = async () => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${apiBase}/auth/verify-registration`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationNumber: registrationNumber.trim() })
      })
      const data = await res.json()
      if (data.success) {
        setMaskedPhone(data.data?.maskedPhone || '')
        setStudentName(data.data?.parentName || 'Parent')
        setStep('phone')
      } else {
        setError(data.message || 'Invalid registration number')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const verifyPhone = async () => {
    setError('')
    setLoading(true)
    try {
      if (useOtp) {
        const res = await fetch(`${apiBase}/auth/request-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ registrationNumber: registrationNumber.trim(), phone: phone.trim() })
        })
        const data = await res.json()
        if (data.success) {
          setDemoOtp(data.demoOtp || null)
          setStep('otp')
        } else {
          setError(data.message || 'Could not send OTP')
        }
      } else {
        const res = await fetch(`${apiBase}/auth/verify-phone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ registrationNumber: registrationNumber.trim(), phone: phone.trim() })
        })
        const data = await res.json()
        if (data.success) {
          handleVerifySuccess(data)
        } else {
          setError(data.message || 'Phone verification failed')
        }
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const verifyOtp = async () => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${apiBase}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() })
      })
      const data = await res.json()
      if (data.success) {
        handleVerifySuccess(data)
      } else {
        setError(data.message || 'Invalid OTP')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const goBack = () => {
    setError('')
    if (step === 'phone') setStep('registration')
    else if (step === 'otp') setStep('phone')
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Parent Information Portal</h1>
          <p>Secure access to your child's academic information</p>
        </div>

        <div className="auth-body">
          {step === 'registration' && (
            <>
              <label>Student Registration Number</label>
              <input
                type="text"
                placeholder="e.g. REG2024001"
                value={registrationNumber}
                onChange={e => setRegistrationNumber(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && verifyRegistration()}
                autoFocus
              />
              <button onClick={verifyRegistration} disabled={loading}>
                {loading ? 'Verifying...' : 'Continue'}
              </button>
            </>
          )}

          {step === 'phone' && (
            <>
              <p className="auth-hint">
                Enter the phone number registered with the institution for student <strong>{registrationNumber}</strong>
                {maskedPhone && ` (Last 4 digits: ${maskedPhone})`}
              </p>
              <label>Registered Phone Number</label>
              <input
                type="tel"
                placeholder="10-digit mobile number"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                onKeyDown={e => e.key === 'Enter' && verifyPhone()}
                autoFocus
              />
              <label className="checkbox-label">
                <input type="checkbox" checked={useOtp} onChange={e => setUseOtp(e.target.checked)} />
                Use OTP verification (OTP sent to registered number)
              </label>
              <div className="auth-actions">
                <button onClick={goBack} variant="secondary">Back</button>
                <button onClick={verifyPhone} disabled={loading}>
                  {loading ? 'Verifying...' : useOtp ? 'Send OTP' : 'Verify'}
                </button>
              </div>
            </>
          )}

          {step === 'otp' && (
            <>
              <p className="auth-hint">
                Enter the 6-digit OTP sent to ****{phone.slice(-4)}
                {demoOtp && (
                  <span className="demo-otp"> (Demo: {demoOtp})</span>
                )}
              </p>
              <label>OTP</label>
              <input
                type="text"
                placeholder="000000"
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={e => e.key === 'Enter' && verifyOtp()}
                maxLength={6}
                autoFocus
              />
              <div className="auth-actions">
                <button onClick={goBack} variant="secondary">Back</button>
                <button onClick={verifyOtp} disabled={loading || otp.length !== 6}>
                  {loading ? 'Verifying...' : 'Verify OTP'}
                </button>
              </div>
            </>
          )}

          {error && <p className="auth-error">{error}</p>}
        </div>
      </div>

      <style>{`
        .auth-container {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 50%, #0d1b2a 100%);
        }
        .auth-card {
          width: 100%;
          max-width: 420px;
          background: var(--bg-secondary);
          border-radius: var(--radius);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          overflow: hidden;
        }
        .auth-header {
          padding: 32px 28px 24px;
          text-align: center;
          border-bottom: 1px solid var(--border);
        }
        .auth-header h1 {
          font-family: var(--font-display);
          font-size: 1.5rem;
          margin-bottom: 8px;
          color: var(--text-primary);
        }
        .auth-header p {
          font-size: 0.9rem;
          color: var(--text-secondary);
        }
        .auth-body {
          padding: 28px;
        }
        .auth-body label {
          display: block;
          font-size: 0.85rem;
          font-weight: 500;
          margin-bottom: 8px;
          color: var(--text-secondary);
        }
        .auth-body input[type="text"],
        .auth-body input[type="tel"] {
          width: 100%;
          padding: 14px 16px;
          background: var(--bg-tertiary);
          border: 1px solid var(--border);
          border-radius: var(--radius-sm);
          color: var(--text-primary);
          font-size: 1rem;
          margin-bottom: 20px;
        }
        .auth-body input:focus {
          outline: none;
          border-color: var(--accent);
          box-shadow: 0 0 0 3px var(--accent-muted);
        }
        .auth-body button {
          width: 100%;
          padding: 14px;
          background: var(--accent);
          color: white;
          border: none;
          border-radius: var(--radius-sm);
          font-size: 1rem;
          font-weight: 600;
        }
        .auth-body button:hover:not(:disabled) {
          background: var(--accent-hover);
        }
        .auth-body button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .auth-body button[variant="secondary"] {
          background: var(--bg-tertiary);
          color: var(--text-secondary);
        }
        .auth-body button[variant="secondary"]:hover {
          background: var(--border);
        }
        .auth-actions {
          display: flex;
          gap: 12px;
        }
        .auth-actions button {
          flex: 1;
        }
        .auth-hint {
          font-size: 0.875rem;
          color: var(--text-secondary);
          margin-bottom: 16px;
          line-height: 1.5;
        }
        .demo-otp {
          color: var(--warning);
          font-weight: 600;
        }
        .checkbox-label {
          display: flex !important;
          align-items: center;
          gap: 8px;
          margin-bottom: 20px;
        }
        .checkbox-label input {
          margin: 0 !important;
          width: auto;
        }
        .auth-error {
          margin-top: 16px;
          padding: 12px;
          background: rgba(239, 68, 68, 0.15);
          border-radius: var(--radius-sm);
          color: var(--error);
          font-size: 0.9rem;
        }
      `}</style>
    </div>
  )
}
