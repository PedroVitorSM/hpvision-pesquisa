import { FloatingAuthExperience } from '@/features/auth/components/FloatingAuthExperience'

export function VerifyDevicePage() {
  return <FloatingAuthExperience initialMode="codigo" defaultVerificationPurpose="dispositivo" />
}
