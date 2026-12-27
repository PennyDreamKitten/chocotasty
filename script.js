/* ==========================================================================
   SIMULADOR DE ORÇAMENTO — CHOCOTASTY
   Regras:
   - Incremento de 50 em 50 unidades
   - Preço único por linha (calculado pela última faixa fechada atingida)
   - Tradicional: 50, 100, 200, 300, 500, 1000
   - 70% Cacau: 200, 300, 500, 1000
   - Mais de 1 sabor na mesma linha: mínimo de 100 un. de cada
   - Mais de 200 un. na mesma linha: libera até 2 rótulos diferentes
   - Nome ou empresa obrigatório para liberar o envio no WhatsApp
   ========================================================================== */

const WHATSAPP_NUMBER = "5521994193227";

const PRICE_TIERS = {
  tradicional: [
    { min: 50, unit: 2.84 },
    { min: 100, unit: 2.25 },
    { min: 200, unit: 1.99 },
    { min: 300, unit: 1.85 },
    { min: 500, unit: 1.80 },
    { min: 1000, unit: 1.75 },
  ],
  cacau70: [
    { min: 200, unit: 2.65 },
    { min: 300, unit: 2.50 },
    { min: 500, unit: 2.30 },
    { min: 1000, unit: 2.10 },
  ],
};

function formatBRL(value) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getTierPrice(lineKey, totalQty) {
  const tiers = PRICE_TIERS[lineKey];
  let matched = null;
  for (const tier of tiers) {
    if (totalQty >= tier.min) {
      matched = tier;
    }
  }
  return matched ? matched.unit : null;
}

function collectLineData(lineKey) {
  const inputs = Array.from(
    document.querySelectorAll(`input[data-line="${lineKey}"]`)
  );
  const selected = [];
  let totalQty = 0;

  for (const input of inputs) {
    const qty = parseInt(input.value, 10) || 0;
    if (qty > 0) {
      selected.push({
        label: input.dataset.label,
        qty,
      });
      totalQty += qty;
    }
  }

  return { selected, totalQty };
}

function evaluateLine(lineKey, minLineQty) {
  const { selected, totalQty } = collectLineData(lineKey);
  const unitPrice = getTierPrice(lineKey, totalQty);
  const warnings = [];
  const infos = [];
  let isValid = true;

  if (totalQty === 0) {
    return {
      selected,
      totalQty,
      unitPrice: null,
      subtotal: 0,
      warnings,
      infos,
      isValid: true,
    };
  }

  if (totalQty < minLineQty) {
    warnings.push(`Mínimo de ${minLineQty} un. para esta linha.`);
    isValid = false;
  }

  if (selected.length > 1) {
    const below100 = selected.filter((item) => item.qty < 100);
    if (below100.length > 0) {
      warnings.push(
        "Ao combinar sabores da mesma linha, o mínimo é de 100 un. de cada sabor."
      );
      isValid = false;
    }
  }

  if (totalQty > 200) {
    infos.push("Esta linha permite até 2 rótulos diferentes inclusos.");
  }

  const subtotal = unitPrice ? totalQty * unitPrice : 0;
  return { selected, totalQty, unitPrice, subtotal, warnings, infos, isValid };
}

function renderFeedback(elId, result) {
  const el = document.getElementById(elId);
  if (!el) return;

  const parts = [];
  if (result.totalQty > 0 && result.unitPrice) {
    parts.push(
      `<p class="ch-fb-ok">Faixa aplicada: <strong>a partir de ${formatBRL(
        result.unitPrice
      )} / un.</strong></p>`
    );
  }
  for (const info of result.infos) {
    parts.push(`<p class="ch-fb-info">✓ ${info}</p>`);
  }
  for (const warn of result.warnings) {
    parts.push(`<p class="ch-fb-warn">⚠ ${warn}</p>`);
  }

  el.innerHTML = parts.join("");
}

function updateSimulator() {
  const trad = evaluateLine("tradicional", 50);
  const c70 = evaluateLine("cacau70", 200);

  document.getElementById("trad-badge").textContent = `${trad.totalQty} un.`;
  document.getElementById("c70-badge").textContent = `${c70.totalQty} un.`;

  renderFeedback("trad-feedback", trad);
  renderFeedback("c70-feedback", c70);

  const summaryItems = document.getElementById("summary-items");
  const totalQty = trad.totalQty + c70.totalQty;
  const totalValue = trad.subtotal + c70.subtotal;
  const hasItems = totalQty > 0;

  if (!hasItems) {
    summaryItems.innerHTML =
      '<p class="ch-summary-empty">Selecione as quantidades ao lado para ver a estimativa.</p>';
  } else {
    const blocks = [];

    if (trad.totalQty > 0) {
      const list = trad.selected
        .map((i) => `${i.qty} un. ${i.label}`)
        .join(", ");
      blocks.push(`
        <div class="ch-summary-line">
          <strong>Linha Tradicional (${trad.totalQty} un.)</strong>
          <span>${list}</span>
          <small>${
            trad.unitPrice
              ? `A partir de ${formatBRL(trad.unitPrice)}/un. = ${formatBRL(
                  trad.subtotal
                )}`
              : "Abaixo do mínimo"
          }</small>
        </div>
      `);
    }

    if (c70.totalQty > 0) {
      const list = c70.selected
        .map((i) => `${i.qty} un. ${i.label}`)
        .join(", ");
      blocks.push(`
        <div class="ch-summary-line">
          <strong>Linha 70% Cacau (${c70.totalQty} un.)</strong>
          <span>${list}</span>
          <small>${
            c70.unitPrice
              ? `A partir de ${formatBRL(c70.unitPrice)}/un. = ${formatBRL(
                  c70.subtotal
                )}`
              : "Abaixo do mínimo de 200 un."
          }</small>
        </div>
      `);
    }

    summaryItems.innerHTML = blocks.join("");
  }

  document.getElementById("summary-qty").textContent = `${totalQty} un.`;
  document.getElementById("summary-total").textContent = `A partir de ${formatBRL(
    totalValue
  )}`;
  document.getElementById("summary-signal").textContent = formatBRL(
    totalValue * 0.5
  );

  // Validação do nome ou empresa
  const nomeInput = document.getElementById("cliente-nome");
  const nomeError = document.getElementById("cliente-nome-error");
  const nome = nomeInput ? nomeInput.value.trim() : "";
  const nomeValid = nome.length > 0;

  if (nomeInput && nomeError) {
    if (!nomeValid && hasItems) {
      nomeInput.classList.add("is-invalid");
      nomeError.textContent = "Informe seu nome ou empresa para enviar.";
    } else {
      nomeInput.classList.remove("is-invalid");
      nomeError.textContent = "";
    }
  }

  // Botão WhatsApp
  const waBtn = document.getElementById("whatsapp-btn");
  const allValid = trad.isValid && c70.isValid && hasItems && nomeValid;

  if (!allValid) {
    waBtn.classList.add("is-disabled");
    waBtn.href = "#";
    waBtn.setAttribute("aria-disabled", "true");
    return;
  }

  waBtn.removeAttribute("aria-disabled");

  const lines = [
    "Olá! Fiz uma simulação no site da ChocoTasty e gostaria de confirmar o orçamento:",
    "",
    `*Nome/Empresa:* ${nome}`,
    "",
  ];

  if (trad.totalQty > 0) {
    lines.push(`*Linha Tradicional (${trad.totalQty} un.)*`);
    trad.selected.forEach((i) => lines.push(`- ${i.qty} un. ${i.label}`));
    lines.push(
      `Estimativa: a partir de ${formatBRL(trad.subtotal)} (${formatBRL(
        trad.unitPrice
      )}/un.)`
    );
    if (trad.totalQty > 200) {
      lines.push("Obs.: opção de até 2 rótulos diferentes inclusa.");
    }
    lines.push("");
  }

  if (c70.totalQty > 0) {
    lines.push(`*Linha 70% Cacau (${c70.totalQty} un.)*`);
    c70.selected.forEach((i) => lines.push(`- ${i.qty} un. ${i.label}`));
    lines.push(
      `Estimativa: a partir de ${formatBRL(c70.subtotal)} (${formatBRL(
        c70.unitPrice
      )}/un.)`
    );
    if (c70.totalQty > 200) {
      lines.push("Obs.: opção de até 2 rótulos diferentes inclusa.");
    }
    lines.push("");
  }

  lines.push(`*Total estimado:* a partir de ${formatBRL(totalValue)}`);
  lines.push(`*Sinal (50%):* ${formatBRL(totalValue * 0.5)}`);
  lines.push("*Obs.:* frete/entrega a calcular.");

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    lines.join("\n")
  )}`;

  waBtn.classList.remove("is-disabled");
  waBtn.href = url;
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".ch-stepper button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.target;
      const step = parseInt(btn.dataset.step, 10);
      const input = document.getElementById(targetId);
      if (!input) return;

      const current = parseInt(input.value, 10) || 0;
      const next = Math.max(0, current + step);
      input.value = next;
      updateSimulator();
    });
  });

  const nomeInput = document.getElementById("cliente-nome");
  if (nomeInput) {
    nomeInput.addEventListener("input", updateSimulator);
  }

  const waBtn = document.getElementById("whatsapp-btn");
  if (waBtn) {
    waBtn.addEventListener("click", (event) => {
      const nome = nomeInput ? nomeInput.value.trim() : "";
      if (!nome) {
        event.preventDefault();
        updateSimulator();
        nomeInput?.focus();
      }
    });
  }

  updateSimulator();
});