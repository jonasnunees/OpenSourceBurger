/**
 * Janela de diálogo reutilizável, exibida sobre a tela atual.
 * Mantém a navegação por teclado dentro da janela e restaura o foco ao fechar.
 */
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  description?: string;
  footer?: ReactNode;
  className?: string;
};

export function Modal({
  open,
  onClose,
  title,
  children,
  description,
  footer,
  className,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Guarda o elemento que tinha foco e a rolagem anterior para restaurá-los ao fechar a janela.
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    if (open) document.body.style.overflow = 'hidden';
    // showModal abre um diálogo nativo sobre a página e impede a interação com o conteúdo atrás dele.
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
    return () => {
      if (open) document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      if (open && previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Intercepta o fechamento nativo por Escape para que a tela responsável atualize seu próprio estado.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        // Confere se o toque ocorreu fora dos limites da janela antes de solicitar o fechamento.
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
      onKeyDown={(event) => {
        // Ao usar Tab ou Shift+Tab, faz o foco circular pelos controles visíveis e habilitados do diálogo.
        if (event.key !== 'Tab') return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]',
          ),
        ).filter(
          (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0,
        );
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      className={
        className ??
        'fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-xl border border-line bg-surface p-6 text-content'
      }
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id={titleId} className="font-display text-3xl font-bold">
          {title}
        </h2>
        <Button variant="ghost" onClick={onClose} aria-label="Fechar modal">
          ✕
        </Button>
      </div>
      {description && (
        <p id={descriptionId} className="mb-5 text-muted">
          {description}
        </p>
      )}
      {children}
      {footer && <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>}
    </dialog>
  );
}
