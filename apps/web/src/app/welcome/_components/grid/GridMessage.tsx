import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';

/**
 * The grid's place when it has no posters to show: what happened, why, and
 * Try again where trying again can help
 */
export default function GridMessage({
  action,
  body,
  onAction,
  title,
}: Readonly<{
  action?: string;
  body?: string;
  onAction?: () => void;
  title: string;
}>) {
  return (
    <div className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2 py-12 text-center">
      <p className="w-full break-words text-body font-medium text-white">
        {title}
      </p>
      {body ? <p className="text-body-sm text-white/60">{body}</p> : null}
      {action && onAction ? (
        <div className="pt-2">
          <Button
            className={HIT_Y[4]}
            onClick={onAction}
            size="sm"
            variant="tonal"
          >
            {action}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
