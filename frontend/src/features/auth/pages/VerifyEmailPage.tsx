import { FloatingAuthExperience } from '@/features/auth/components/FloatingAuthExperience'

export function VerifyEmailPage() {
  return <FloatingAuthExperience initialMode="codigo" defaultVerificationPurpose="verificacao" />
}
