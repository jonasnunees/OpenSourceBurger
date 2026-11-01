/**
 * Controla a escolha de opções, adicionais, quantidades e observações de um produto.
 * Calcula uma prévia e grava o produto e os acompanhamentos após validar as escolhas.
 */
import { useEffect, useId, useState } from 'react';
import type { Product } from '../../types/product';
import type { CartItem } from '../../types/cart';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { QuantityControl } from '../ui/QuantityControl';
import {
  createCustomizedItem,
  restoreCustomization,
  toggleOption,
} from '../../utils/product-customization';
import type { Customization } from '../../utils/product-customization';
import { calculateItemTotal } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';
import { saveCustomization } from '../../services/cart-service';
import { getProducts } from '../../services/catalog-service';
import { CustomizationNotes } from './CustomizationNotes';
import './product-customization.css';

export function ProductCustomization({
  product,
  onClose,
  item,
}: {
  product: Product;
  onClose: () => void;
  item?: CartItem;
}) {
  const id = useId();
  const [state, setState] = useState<Customization>(() => {
    try {
      return restoreCustomization(product, item);
    } catch {
      const known = new Set(
        [...product.optionGroups.flatMap((group) => group.options), ...product.addOns].map(
          (option) => option.id,
        ),
      );
      return restoreCustomization(
        product,
        item
          ? { ...item, selections: item.selections.filter((selection) => known.has(selection.id)) }
          : undefined,
      );
    }
  });
  const stale = item?.selections.some(
    (selection) =>
      ![...product.optionGroups.flatMap((group) => group.options), ...product.addOns].some(
        (option) => option.id === selection.id,
      ),
  );
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState('');
  const [companions, setCompanions] = useState<Product[]>([]);
  const [companionError, setCompanionError] = useState(false);
  const [companionLoading, setCompanionLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const sections = [
    ...(product.ingredients ? [{ id: 'ingredients', name: 'Ingredientes' }] : []),
    ...product.optionGroups.map((group) => ({ id: `group-${group.id}`, name: group.name })),
    ...(product.addOns.length ? [{ id: 'addons', name: 'Adicionais' }] : []),
    ...(!product.ingredients ? [{ id: 'notes', name: 'Observações' }] : []),
    ...(product.companionIds?.length ? [{ id: 'companions', name: 'Leve Também' }] : []),
  ];
  const [active, setActive] = useState(sections[0].id);
  useEffect(() => {
    if (!product.companionIds?.length) return;
    const controller = new AbortController();
    getProducts(controller.signal).then(
      (products) => {
        if (controller.signal.aborted) return;
        setCompanions(
          product.companionIds!.flatMap((companionId) => {
            const candidate = products.find((value) => value.id === companionId);
            return candidate ? [candidate] : [];
          }),
        );
        setCompanionError(false);
        setCompanionLoading(false);
      },
      () => {
        if (!controller.signal.aborted) {
          setCompanionError(true);
          setCompanionLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [product.companionIds, attempt]);
  let total = null;
  let validation = '';
  try {
    total = calculateItemTotal(createCustomizedItem(product, state, 'preview'));
    for (const companion of companions) {
      const quantity = quantities[companion.id] ?? 0;
      if (quantity)
        total = money(
          total +
            calculateItemTotal(
              createCustomizedItem(
                companion,
                { groups: {}, addOns: [], notes: '', quantity },
                'preview-companion',
              ),
            ),
        );
    }
  } catch (reason) {
    validation = reason instanceof Error ? reason.message : 'Confira suas escolhas';
  }
  const notes = (
    <CustomizationNotes
      options={product.quickNotes}
      value={state.notes}
      onChange={(notes) => setState({ ...state, notes })}
      onError={setError}
    />
  );
  return (
    <Modal open title={product.name} onClose={onClose} className="customization-dialog">
      <form
        className="customization-form"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            const next = createCustomizedItem(product, state, item?.id ?? crypto.randomUUID());
            const extras = companions
              .filter((companion) => quantities[companion.id] > 0)
              .map((companion) =>
                createCustomizedItem(
                  companion,
                  { groups: {}, addOns: [], notes: '', quantity: quantities[companion.id] },
                  crypto.randomUUID(),
                ),
              );
            saveCustomization(next, extras, Boolean(item));
            onClose();
            window.location.hash = '/carrinho';
          } catch (reason) {
            setError(
              reason instanceof Error ? reason.message : 'Não foi possível salvar o carrinho',
            );
          }
        }}
      >
        <div role="tablist" aria-label="Seções de personalização" className="customization-tabs">
          {sections.map((section, index) => (
            <button
              key={section.id}
              id={`${id}-tab-${section.id}`}
              type="button"
              role="tab"
              aria-selected={active === section.id}
              aria-controls={`${id}-panel-${section.id}`}
              tabIndex={active === section.id ? 0 : -1}
              onClick={(event) => {
                setActive(section.id);
                event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
              }}
              onKeyDown={(event) => {
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? sections.length - 1
                      : event.key === 'ArrowRight'
                        ? (index + 1) % sections.length
                        : event.key === 'ArrowLeft'
                          ? (index + sections.length - 1) % sections.length
                          : null;
                if (next === null) return;
                event.preventDefault();
                setActive(sections[next].id);
                document.getElementById(`${id}-tab-${sections[next].id}`)?.focus();
              }}
            >
              {section.name}
            </button>
          ))}
        </div>
        <div className="customization-content">
          {item && (
            <p className="mb-4 text-sm text-muted">
              Ao salvar, serão aplicadas as opções e os preços atuais do cardápio.
            </p>
          )}
          {stale && (
            <Checkbox
              label="Conferi as escolhas: remover opções que saíram do cardápio"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
            />
          )}
          {sections.map((section) => (
            <section
              key={section.id}
              role="tabpanel"
              id={`${id}-panel-${section.id}`}
              aria-labelledby={`${id}-tab-${section.id}`}
              hidden={active !== section.id}
              tabIndex={0}
            >
              {section.id === 'ingredients' ? (
                <div className="space-y-5">
                  <div>
                    <h3>Ingredientes do lanche</h3>
                    <p className="customization-notice">
                      Para remover um ingrediente, utilize o campo de observação.
                    </p>
                    <ul className="customization-ingredients">
                      {product.ingredients?.map((ingredient, index) => (
                        <li key={index}>
                          <span aria-hidden="true">✓ </span>
                          {ingredient}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {notes}
                </div>
              ) : null}
              {product.optionGroups
                .filter((group) => `group-${group.id}` === section.id)
                .map((group) => (
                  <fieldset key={group.id}>
                    <legend>
                      {group.name}{' '}
                      <span className="customization-badge">
                        {group.minSelections > 0 ? 'Obrigatório' : 'Opcional'} ·{' '}
                        {group.minSelections > 1
                          ? `De ${group.minSelections} a ${group.maxSelections}`
                          : `Até ${group.maxSelections}`}
                      </span>
                    </legend>
                    {group.minSelections === 0 && (state.groups[group.id]?.length ?? 0) > 0 && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setState({ ...state, groups: { ...state.groups, [group.id]: [] } })
                        }
                      >
                        Limpar escolhas de {group.name}
                      </Button>
                    )}
                    {group.options.map((option) => {
                      const selected = state.groups[group.id] ?? [];
                      const locked =
                        group.id === 'extras' &&
                        selected.some(
                          (value) =>
                            group.options.find((candidate) => candidate.id === value)?.exclusive,
                        ) &&
                        !selected.includes(option.id);
                      return (
                        <label key={option.id} className="customization-option">
                          <input
                            type={group.maxSelections === 1 ? 'radio' : 'checkbox'}
                            name={`${id}-${group.id}`}
                            checked={selected.includes(option.id)}
                            disabled={locked}
                            onChange={() => {
                              try {
                                setState({
                                  ...state,
                                  groups: {
                                    ...state.groups,
                                    [group.id]: toggleOption(group, selected, option.id),
                                  },
                                });
                                setError('');
                              } catch (reason) {
                                setError(
                                  reason instanceof Error ? reason.message : 'Limite atingido',
                                );
                              }
                            }}
                          />
                          <span>{option.name}</span>
                          {(option.price > 0 || group.replacesBasePrice) && (
                            <strong>
                              {group.replacesBasePrice ? '' : '+ '}
                              {formatCurrency(option.price)}
                            </strong>
                          )}
                        </label>
                      );
                    })}
                  </fieldset>
                ))}
              {section.id === 'addons' ? (
                <fieldset>
                  <legend>Adicionar ingredientes · Opcional</legend>
                  {product.addOns.map((option) => (
                    <Checkbox
                      key={option.id}
                      label={`${option.name} · + ${formatCurrency(option.price)}${option.available ? '' : ' · Indisponível'}`}
                      disabled={!option.available}
                      checked={state.addOns.includes(option.id)}
                      onChange={(event) =>
                        setState({
                          ...state,
                          addOns: event.target.checked
                            ? [...state.addOns, option.id]
                            : state.addOns.filter((value) => value !== option.id),
                        })
                      }
                    />
                  ))}
                </fieldset>
              ) : null}
              {section.id === 'notes' ? notes : null}
              {section.id === 'companions' ? (
                <div className="space-y-4">
                  <h3>Leve Também · Opcional</h3>
                  {companionError ? (
                    <div role="alert">
                      Não foi possível carregar os acompanhamentos.{' '}
                      <Button
                        onClick={() => {
                          setCompanionLoading(true);
                          setCompanionError(false);
                          setAttempt((value) => value + 1);
                        }}
                      >
                        Tentar novamente
                      </Button>
                    </div>
                  ) : companionLoading ? (
                    <p role="status">Carregando acompanhamentos…</p>
                  ) : companions.length === 0 ? (
                    <p role="status">Nenhum acompanhamento disponível.</p>
                  ) : (
                    companions.map((companion) => {
                      const available =
                        companion.available &&
                        !companion.optionGroups.some((group) => group.minSelections > 0);
                      return (
                        <div className="customization-companion" key={companion.id}>
                          <div className="customization-companion-info">
                            <span className="customization-companion-thumb" aria-hidden="true">
                              {companion.id.includes('batata') ? '🍟' : '🥤'}
                            </span>
                            <div>
                              <h4>
                                {companion.name}{' '}
                                <strong>+ {formatCurrency(companion.price)}</strong>
                              </h4>
                              <p className="text-sm text-muted">
                                {companion.subcategoryName}
                                {available ? '' : ' · Indisponível para adicionar aqui'}
                              </p>
                            </div>
                          </div>
                          <QuantityControl
                            label={`Quantidade de ${companion.name}`}
                            min={0}
                            value={quantities[companion.id] ?? 0}
                            disabled={!available}
                            onChange={(quantity) =>
                              setQuantities({ ...quantities, [companion.id]: quantity })
                            }
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </section>
          ))}
          <div className="mt-6">
            <QuantityControl
              label="Quantidade do produto"
              value={state.quantity}
              onChange={(quantity) => setState({ ...state, quantity })}
            />
          </div>
        </div>
        <footer className="customization-footer">
          <p role="status" className="text-sm text-muted">
            {validation}
          </p>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <Button
            className="w-full rounded-full"
            type="submit"
            disabled={total === null || (stale && !acknowledged)}
          >
            {item ? 'Salvar alterações' : 'Adicionar'}
            {total !== null ? ` · ${formatCurrency(total)}` : ''}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
