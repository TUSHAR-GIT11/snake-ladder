import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/auth-context';
import {
  getPendingSignupBonusUserIds,
  hasShownSignupBonus,
  markSignupBonusShown,
  subscribeToPendingSignupBonus,
  verifySignupBonusInWallet,
} from '@/services/signup-bonus';
import { SignupBonusModal } from '@/components/modals/signup-bonus-modal';

function logVerificationError(error: unknown) {
  const record = typeof error === 'object' && error !== null
    ? error as Record<string, unknown>
    : {};

  console.error('[signup-bonus] Could not verify signup bonus', {
    code: typeof record.code === 'string' ? record.code : null,
    message: typeof record.message === 'string' ? record.message : String(error),
    details: typeof record.details === 'string' ? record.details : null,
    hint: typeof record.hint === 'string' ? record.hint : null,
  });
}

function wait(duration: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, duration));
}

export function SignupBonusController() {
  const router = useRouter();
  const { user, session, loading } = useAuth();
  const [pendingSignupUserId, setPendingSignupUserId] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(
    () => subscribeToPendingSignupBonus(setPendingSignupUserId),
    [],
  );

  useEffect(() => {
    if (!user?.id) return;

    let active = true;
    void getPendingSignupBonusUserIds()
      .then((userIds) => {
        if (active && userIds.includes(user.id)) setPendingSignupUserId(user.id);
      })
      .catch(logVerificationError);

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (loading || !session || !user?.id || pendingSignupUserId !== user.id) return;

    let active = true;
    const verifyBonus = async () => {
      try {
        if (await hasShownSignupBonus(user.id)) return;

        let isVerified = false;
        for (let attempt = 0; attempt < 4 && active; attempt += 1) {
          isVerified = await verifySignupBonusInWallet(user.id);
          if (isVerified) break;
          if (attempt < 3) await wait(500);
        }

        if (!active || !isVerified) return;
        await markSignupBonusShown(user.id);
        if (active) setVisible(true);
      } catch (error) {
        logVerificationError(error);
      }
    };

    void verifyBonus();
    return () => {
      active = false;
    };
  }, [loading, pendingSignupUserId, session, user?.id]);

  const handleAwesome = () => {
    setVisible(false);
    router.replace('/home');
  };

  return <SignupBonusModal visible={visible} onAwesome={handleAwesome} />;
}
