export type SiteTemplateType =
  | 'landing'
  | 'management_panel'
  | 'event_signup'
  | 'form_cadastro'
  | 'church_ministry'
  | 'clinic_form'
  | 'prescription_doc'
  | 'sales_receipt'
  | 'auth_portal'
  | 'ecommerce_store'
  | 'web_app';

export interface StoreProductItem {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  category: string;
  badge?: string;
}

export interface StoredSite {
  slug: string;
  subdomain: string;
  templateType: SiteTemplateType;
  ownerId: string;
  title: string;
  subtitle: string;
  accentColor: string;
  badgeLabel: string;
  heroCta: string;
  sections: Array<{ heading: string; body: string }>;
  products?: StoreProductItem[];
  documentMeta?: {
    issuerName: string;
    issuerDocument: string;
    referenceCode: string;
    defaultInstructions: string;
  };
  includeSignupForm: boolean;
  footerText: string;
  defaultManagerEmail?: string;
  createdAt: string;
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function renderGeneratedSiteHtml(
  site: StoredSite,
  options?: { previewOnly?: boolean }
): string {
  const isPreviewOnly = Boolean(options?.previewOnly);
  const safeSlug = escapeHtml(site.slug);
  const safeSubdomain = escapeHtml(site.subdomain || 'app');
  const safeTitle = escapeHtml(site.title);
  const safeSub = escapeHtml(site.subtitle);
  const safeBadge = escapeHtml(site.badgeLabel);
  const safeCta = escapeHtml(site.heroCta);
  const safeFooter = escapeHtml(site.footerText);
  const safeManagerEmail = escapeHtml(
    site.defaultManagerEmail || `gestao@${site.subdomain || 'app'}.blubeck.app`
  );
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(site.accentColor) ? site.accentColor : '#06b6d4';

  const sectionsHtml = site.sections
    .map(
      (s) => `
      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:20px;">
        <h3 style="margin:0 0 8px 0;font-size:17px;color:#ffffff;">${escapeHtml(s.heading)}</h3>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#94a3b8;">${escapeHtml(s.body)}</p>
      </div>`
    )
    .join('');

  // Store catalog & cart (for ecommerce_store)
  const products = Array.isArray(site.products) ? site.products : [];
  const storeHtml =
    site.templateType === 'ecommerce_store' && products.length > 0
      ? `
      <section id="loja" style="margin-top:32px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;">
          <h2 style="margin:0;font-size:22px;color:#ffffff;">Catálogo de Produtos · Compra &amp; Venda</h2>
          <span style="font-size:12px;color:${safeAccent};font-family:monospace;">Subdomínio: ${safeSubdomain}.blubeck.app</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;">
          ${products
            .map(
              (p) => `
            <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:18px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div>
                <div style="font-size:11px;text-transform:uppercase;color:${safeAccent};margin-bottom:6px;">${escapeHtml(p.category || 'Produto')}</div>
                <h4 style="margin:0 0 6px 0;font-size:16px;color:#ffffff;">${escapeHtml(p.name)}</h4>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#94a3b8;">${escapeHtml(p.description)}</p>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid #1e293b;">
                <strong style="font-size:16px;color:#34d399;">${escapeHtml(formatBrl(p.priceCents))}</strong>
                <button type="button" data-add-id="${escapeHtml(p.id)}" data-add-name="${escapeHtml(p.name)}" data-add-price="${p.priceCents}" class="add-cart-btn" style="padding:8px 12px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:12px;cursor:pointer;">Adicionar</button>
              </div>
            </div>`
            )
            .join('')}
        </div>

        <div id="checkoutBox" style="margin-top:24px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:22px;">
          <h3 style="margin:0 0 10px 0;font-size:18px;color:#ffffff;">Carrinho &amp; Checkout</h3>
          <div id="cartItems" style="font-size:13px;color:#94a3b8;margin-bottom:14px;">Seu carrinho está vazio. Clique em "Adicionar" em qualquer produto acima.</div>
          <div id="cartTotal" style="font-size:16px;font-weight:700;color:#ffffff;margin-bottom:16px;">Total: R$ 0,00</div>
          <form id="orderForm" style="display:grid;gap:10px;">
            <input name="buyerName" required placeholder="Nome completo do comprador" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="buyerEmail" type="email" required placeholder="E-mail para receber o recibo" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="buyerPhone" placeholder="WhatsApp / Telefone" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="deliveryNotes" placeholder="Endereço de entrega ou forma de pagamento combinada" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <button type="submit" style="padding:12px 18px;border-radius:8px;border:none;background:#10b981;color:#052e16;font-weight:700;font-size:14px;cursor:pointer;">Finalizar Pedido e Gerar Recibo</button>
          </form>
          <div id="orderMsg" style="margin-top:12px;font-size:13px;color:#34d399;"></div>
        </div>
      </section>`
      : '';

  // Printable Document Section (for prescription_doc or sales_receipt)
  const docMeta = site.documentMeta;
  const isPrintableDoc =
    site.templateType === 'prescription_doc' || site.templateType === 'sales_receipt';
  const documentHtml = isPrintableDoc
    ? `
      <section id="documento" style="margin-top:32px;background:#ffffff;color:#0f172a;border-radius:14px;padding:28px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #e2e8f0;padding-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#0284c7;">${site.templateType === 'prescription_doc' ? 'Documento de Receita / Orientação' : 'Recibo de Compra e Venda'}</div>
            <h2 style="margin:4px 0 0 0;font-size:22px;">${escapeHtml(docMeta?.issuerName || site.title)}</h2>
            <div style="font-size:12px;color:#475569;">Registro/Doc: ${escapeHtml(docMeta?.issuerDocument || 'Emitido via Blubeck')}</div>
          </div>
          <div style="text-align:right;font-family:monospace;font-size:12px;color:#334155;">
            <div>Protocolo: ${escapeHtml(docMeta?.referenceCode || safeSlug.toUpperCase())}</div>
            <div>Data: ${new Date().toLocaleDateString('pt-BR')}</div>
          </div>
        </div>
        <div style="margin-top:18px;display:grid;gap:12px;">
          <label style="font-size:12px;font-weight:600;color:#334155;">Destinatário / Paciente / Comprador
            <input id="docTargetName" placeholder="Digite o nome completo para impressão" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" />
          </label>
          <label style="font-size:12px;font-weight:600;color:#334155;">${site.templateType === 'prescription_doc' ? 'Prescrição / Orientações Detalhadas' : 'Descrição dos Itens / Valor da Compra e Venda'}
            <textarea id="docBodyText" rows="5" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">${escapeHtml(docMeta?.defaultInstructions || site.subtitle)}</textarea>
          </label>
        </div>
        <div style="margin-top:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div style="font-size:12px;color:#64748b;">Assinatura / Carimbo do Emitente: _______________________________</div>
          ${
            isPreviewOnly
              ? `<span style="padding:8px 14px;border-radius:8px;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;">Impressão/PDF bloqueada na degustação (2h)</span>`
              : `<button type="button" onclick="window.print()" style="padding:10px 18px;border:none;border-radius:8px;background:#0f172a;color:#ffffff;font-weight:700;font-size:13px;cursor:pointer;">Imprimir / Salvar PDF</button>`
          }
        </div>
      </section>`
    : '';

  // Tailored Lead / Registration Form
  let formTitle = 'Cadastro de Pessoa / Cliente';
  let formSubtitle = 'Preencha os dados abaixo. Todos os cadastros ficam visíveis logo abaixo na tela principal.';
  let extraLabel = 'Observação / Detalhe';
  if (site.templateType === 'church_ministry') {
    formTitle = 'Cadastro de Membro & Ministério';
    formSubtitle = 'Informe seus dados e o ministério ou célula que deseja participar.';
    extraLabel = 'Ministério / Célula de interesse (Ex.: Louvor, Mídia, Diaconia, Jovens)';
  } else if (site.templateType === 'clinic_form') {
    formTitle = 'Formulário Clínico & Agendamento';
    formSubtitle = 'Preencha os dados do paciente para triagem e agendamento.';
    extraLabel = 'Especialidade / Convênio / Motivo do atendimento';
  } else if (site.templateType === 'event_signup') {
    formTitle = 'Inscrição no Evento';
    formSubtitle = 'Garanta sua vaga preenchendo seus dados de participante.';
    extraLabel = 'Tipo de ingresso / Turma / Empresa';
  } else if (site.templateType === 'management_panel') {
    formTitle = 'Cadastro Direto de Pessoa / Fornecedor / Evento';
    formSubtitle = 'Cadastre novos contatos ou participantes para visualização imediata na tela principal.';
    extraLabel = 'Setor / Evento / CPF ou Cargo';
  }

  const formHtml = site.includeSignupForm
    ? `
      <section id="cadastro" style="margin-top:28px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:24px;">
        <h2 style="margin:0 0 6px 0;font-size:20px;color:#ffffff;">${escapeHtml(formTitle)}</h2>
        <p style="margin:0 0 18px 0;font-size:13px;color:#94a3b8;">${escapeHtml(formSubtitle)}</p>
        <form id="leadForm" style="display:grid;gap:12px;">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
            <input name="name" required placeholder="Nome completo" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="email" type="email" required placeholder="E-mail" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="phone" placeholder="WhatsApp / Telefone" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="extraField" placeholder="${escapeHtml(extraLabel)}" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          </div>
          <textarea name="notes" rows="2" placeholder="Detalhes adicionais do formulário..." style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;"></textarea>
          <button type="submit" style="padding:12px 18px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:14px;cursor:pointer;">${safeCta}</button>
          <p id="leadMsg" style="margin:4px 0 0 0;font-size:13px;color:#34d399;"></p>
        </form>
      </section>`
    : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    @keyframes roboFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
    }
    @keyframes roboPulse {
      0%, 100% { filter: drop-shadow(0 0 8px rgba(6,182,212,0.45)); }
      50% { filter: drop-shadow(0 0 18px rgba(6,182,212,0.95)); }
    }
    .robo-avatar {
      animation: roboFloat 3.2s ease-in-out infinite, roboPulse 2.6s ease-in-out infinite;
    }
    .robo-avatar.thinking {
      animation: roboFloat 0.6s ease-in-out infinite, roboPulse 0.7s ease-in-out infinite;
    }
    .scroll-strip {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 6px;
      scrollbar-width: thin;
      scrollbar-color: #22d3ee #0e131d;
    }
    .scroll-strip::-webkit-scrollbar { height: 7px; }
    .scroll-strip::-webkit-scrollbar-track { background: #07090e; border-radius: 999px; }
    .scroll-strip::-webkit-scrollbar-thumb { background: #0891b2; border-radius: 999px; }
  </style>
</head>
<body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#07090e;color:#f1f5f9;">
  <!-- Top Mode Switcher Bar -->
  ${
    isPreviewOnly
      ? `<div style="background:#78350f;border-bottom:1px solid #f59e0b;color:#fef3c7;padding:8px 16px;font-size:12px;text-align:center;font-weight:600;">Modo Degustação (2h) — Somente Prévia no App · Download, cópia e link externo liberados após pagamento e ativação pelo Administrador.</div>`
      : ''
  }
  <header style="position:sticky;top:0;z-index:25;background:rgba(7,9,14,0.94);backdrop-filter:blur(8px);border-bottom:1px solid #1e293b;">
    <div style="max-width:1040px;margin:0 auto;padding:12px 18px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <span style="font-size:11px;font-family:monospace;color:${safeAccent};padding:3px 9px;border-radius:6px;background:#0e131d;border:1px solid #1e293b;">${safeSubdomain}.blubeck.app</span>
        <strong id="topBarTitle" style="font-size:14px;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:300px;">${safeTitle}</strong>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <button type="button" id="tabMainBtn" style="padding:8px 14px;border-radius:8px;border:1px solid ${safeAccent};background:${safeAccent};color:#07090e;font-weight:700;font-size:12px;cursor:pointer;">Visão Principal</button>
        <button type="button" id="tabDashBtn" style="padding:8px 14px;border-radius:8px;border:1px solid #10b981;background:#0e131d;color:#34d399;font-weight:700;font-size:12px;cursor:pointer;">Dashboard de Controle</button>
      </div>
    </div>
  </header>

  <div style="max-width:1040px;margin:0 auto;padding:28px 18px 56px;">
    <!-- DEDICATED CONTROL DASHBOARD FOR THE REQUESTER -->
    <section id="dashboardControleView" style="display:none;margin-bottom:28px;">
      <div style="background:linear-gradient(145deg,#0c1626,#0a0f18);border:1px solid #10b981;border-radius:16px;padding:22px;margin-bottom:20px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-size:11px;font-family:monospace;color:#34d399;text-transform:uppercase;letter-spacing:0.06em;">Central do Solicitante &amp; Administrador</div>
            <h2 style="margin:4px 0 4px 0;font-size:22px;color:#ffffff;">Dashboard de Controle — <span id="dashSiteName">${safeTitle}</span></h2>
            <p style="margin:0;font-size:12px;color:#94a3b8;">Acompanhe indicadores, filtre cadastros, edite o painel, exporte relatórios e controle todas as operações deste link em um só lugar.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <span id="dashAuthPill" style="font-size:11px;font-family:monospace;padding:6px 10px;border-radius:8px;background:#07090e;border:1px solid #334155;color:#fbbf24;">Visualização · Entre abaixo para editar</span>
            ${
              isPreviewOnly
                ? `<span style="padding:8px 12px;border-radius:8px;border:1px solid #f59e0b;background:#451a03;color:#fde68a;font-weight:600;font-size:11px;">Download/Exportação bloqueada na degustação</span>`
                : `<button type="button" id="dashExportCsvBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #0891b2;background:#07090e;color:#67e8f9;font-weight:600;font-size:12px;cursor:pointer;">Exportar Relatório (.csv)</button>`
            }
            <button type="button" id="dashGoMainBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #334155;background:#07090e;color:#e2e8f0;font-weight:600;font-size:12px;cursor:pointer;">Ver Página Pública</button>
          </div>
        </div>

        <!-- Inline Quick Unlock Box inside Dashboard when not logged in as manager -->
        <div id="dashQuickLoginBox" style="margin-top:16px;padding:14px;border-radius:12px;background:#07090e;border:1px solid #0e7490;">
          <div style="font-size:12px;font-weight:700;color:#67e8f9;margin-bottom:8px;">Desbloquear Controle Total do Solicitante (${safeManagerEmail} ou usuário master)</div>
          <form id="dashLoginForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;align-items:center;">
            <input name="email" type="text" required value="${safeManagerEmail}" placeholder="E-mail padrão ou master" style="padding:9px 11px;border-radius:8px;border:1px solid #1e293b;background:#0e131d;color:#f1f5f9;font-size:13px;" />
            <input name="password" type="password" required placeholder="Senha Padrão ou Senha Master" style="padding:9px 11px;border-radius:8px;border:1px solid #1e293b;background:#0e131d;color:#f1f5f9;font-size:13px;" />
            <button type="submit" style="padding:9px 14px;border-radius:8px;border:none;background:#10b981;color:#052e16;font-weight:700;font-size:13px;cursor:pointer;">Liberar Dashboard</button>
          </form>
          <div id="dashLoginMsg" style="margin-top:6px;font-size:12px;color:#34d399;"></div>
        </div>
      </div>

      <!-- KPI Grid -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px;">
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:14px;">
          <div style="font-size:11px;color:#94a3b8;">Total de Operações</div>
          <div id="dashKpiTotal" style="font-size:24px;font-weight:700;font-family:monospace;color:${safeAccent};margin-top:4px;">0</div>
        </div>
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:14px;">
          <div style="font-size:11px;color:#94a3b8;">Pagos / Concluídos</div>
          <div id="dashKpiDone" style="font-size:24px;font-weight:700;font-family:monospace;color:#34d399;margin-top:4px;">0</div>
        </div>
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:14px;">
          <div style="font-size:11px;color:#94a3b8;">Pendentes / Em Aberto</div>
          <div id="dashKpiPending" style="font-size:24px;font-weight:700;font-family:monospace;color:#fbbf24;margin-top:4px;">0</div>
        </div>
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:14px;">
          <div style="font-size:11px;color:#94a3b8;">Pessoas Cadastradas</div>
          <div id="dashKpiLeads" style="font-size:24px;font-weight:700;font-family:monospace;color:#60a5fa;margin-top:4px;">0</div>
        </div>
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:14px;">
          <div style="font-size:11px;color:#94a3b8;">Movimentação Estimada</div>
          <div id="dashKpiRevenue" style="font-size:20px;font-weight:700;font-family:monospace;color:#34d399;margin-top:6px;">R$ 0,00</div>
        </div>
      </div>

      <!-- Category Breakdown + Site Title Editor -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:16px;margin-bottom:20px;">
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:18px;">
          <h3 style="margin:0 0 12px 0;font-size:15px;color:#ffffff;">Resumo por Área de Gerenciamento</h3>
          <div id="dashCategoryBars" style="display:grid;gap:10px;font-size:12px;"></div>
        </div>

        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:18px;">
          <h3 style="margin:0 0 6px 0;font-size:15px;color:#ffffff;">Personalizar Painel (Sem Código)</h3>
          <p style="margin:0 0 10px 0;font-size:11px;color:#94a3b8;">Ajuste o nome e a descrição exibidos na tela principal (requer login de gerente/master).</p>
          <form id="dashMetaForm" style="display:grid;gap:8px;">
            <input id="dashMetaTitle" name="title" value="${safeTitle}" placeholder="Título do sistema / evento" style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;" />
            <input id="dashMetaSubtitle" name="subtitle" value="${safeSub}" placeholder="Descrição principal" style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;" />
            <button type="submit" style="padding:8px 12px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:12px;cursor:pointer;">Salvar Nome e Descrição</button>
            <div id="dashMetaMsg" style="font-size:11px;color:#34d399;"></div>
          </form>
        </div>
      </div>

      <!-- Filter + Quick Add + Filtered Operations & Leads inside Dashboard -->
      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:18px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;font-size:16px;color:#ffffff;">Controle de Lançamentos &amp; Cadastros</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <input id="dashSearchInput" placeholder="Buscar item, pessoa ou referência..." style="padding:7px 11px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;min-width:200px;" />
            <select id="dashStatusFilter" style="padding:7px 11px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;">
              <option value="Todos">Todos os status</option>
              <option value="Ativo">Ativo</option>
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
              <option value="Concluído">Concluído</option>
            </select>
          </div>
        </div>

        <form id="dashQuickOpForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #1e293b;">
          <select name="category" style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;">
            <option value="Pagamentos & Caixa">Pagamentos &amp; Caixa</option>
            <option value="Eventos & Ingressos">Eventos &amp; Ingressos</option>
            <option value="Estoque & Produtos">Estoque &amp; Produtos</option>
            <option value="Cadastros & Clientes">Cadastros &amp; Clientes</option>
            <option value="Atendimento & Agenda">Atendimento &amp; Agenda</option>
          </select>
          <input name="title" required placeholder="Nova operação..." style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;" />
          <input name="reference" placeholder="Referência" style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;" />
          <input name="amount" placeholder="R$ / Qtd" style="padding:8px 10px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:12px;" />
          <button type="submit" style="padding:8px 12px;border-radius:8px;border:none;background:#10b981;color:#052e16;font-weight:700;font-size:12px;cursor:pointer;">+ Adicionar</button>
        </form>

        <div id="dashOpsList" style="display:grid;gap:8px;margin-bottom:18px;"></div>
        <h4 style="margin:0 0 8px 0;font-size:14px;color:#67e8f9;">Pessoas Cadastradas Filtradas</h4>
        <div id="dashLeadsList" style="display:grid;gap:8px;"></div>
      </div>
    </section>

    <div id="mainSiteView">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
      <span style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${safeAccent};">${safeBadge}</span>
      <span style="font-size:11px;font-family:monospace;color:#94a3b8;background:#0e131d;border:1px solid #1e293b;padding:4px 10px;border-radius:999px;">${safeSubdomain}.blubeck.app</span>
    </div>
    <h1 id="siteTitleText" style="margin:0 0 10px 0;font-size:32px;line-height:1.15;color:#ffffff;">${safeTitle}</h1>
    <p id="siteSubtitleText" style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#94a3b8;max-width:760px;">${safeSub}</p>

    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
      <button type="button" id="heroOpenDashBtn" style="display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:8px;border:1px solid #10b981;background:#10b981;color:#052e16;font-weight:700;font-size:13px;cursor:pointer;">Abrir Dashboard de Controle</button>
      <a href="#robozinho-ia" style="display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:8px;background:${safeAccent};color:#07090e;font-weight:700;font-size:13px;text-decoration:none;">Falar com Robozinho IA</a>
      <a href="#painel-gerenciamento" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#0e131d;border:1px solid #334155;color:#e2e8f0;font-weight:600;font-size:13px;text-decoration:none;">Ver Gerenciamento</a>
      ${site.includeSignupForm ? `<a href="#cadastro" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#0e131d;border:1px solid #334155;color:#e2e8f0;font-weight:600;font-size:13px;text-decoration:none;">${safeCta}</a>` : ''}
      <a href="#portal-acesso" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#0e131d;border:1px solid #0e7490;color:#67e8f9;font-weight:600;font-size:13px;text-decoration:none;">Login de Gerenciamento</a>
    </div>

    <!-- Summary Counters -->
    <div style="margin-top:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;">
      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:10px;padding:14px;">
        <div style="font-size:11px;color:#94a3b8;">Operações de Gerenciamento</div>
        <div id="countMgmt" style="font-size:22px;font-weight:700;font-family:monospace;color:${safeAccent};margin-top:4px;">0</div>
      </div>
      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:10px;padding:14px;">
        <div style="font-size:11px;color:#94a3b8;">Pessoas &amp; Formulários</div>
        <div id="countLeads" style="font-size:22px;font-weight:700;font-family:monospace;color:#34d399;margin-top:4px;">0</div>
      </div>
      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:10px;padding:14px;">
        <div style="font-size:11px;color:#94a3b8;">Pedidos / Compras</div>
        <div id="countOrders" style="font-size:22px;font-weight:700;font-family:monospace;color:#60a5fa;margin-top:4px;">0</div>
      </div>
    </div>

    <!-- ROBOZINHO INTELIGENTE BLUBECK -->
    <section id="robozinho-ia" style="margin-top:26px;background:linear-gradient(145deg,#0c1524,#0a0f18);border:1px solid #0891b2;border-radius:16px;padding:20px;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;margin-bottom:14px;">
        <div style="display:flex;align-items:center;gap:14px;">
          <div id="roboAvatarWrap" class="robo-avatar" style="width:58px;height:58px;border-radius:14px;background:#07090e;border:1px solid #22d3ee;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <svg width="42" height="42" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Robozinho Inteligente Blubeck">
              <line x1="32" y1="6" x2="32" y2="15" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"/>
              <circle cx="32" cy="5" r="4" fill="#34d399"/>
              <rect x="13" y="16" width="38" height="28" rx="9" fill="#0f172a" stroke="#22d3ee" stroke-width="2.5"/>
              <circle cx="24" cy="29" r="4.5" fill="#22d3ee"/>
              <circle cx="40" cy="29" r="4.5" fill="#22d3ee"/>
              <rect x="23" y="36" width="18" height="3.5" rx="1.75" fill="#34d399"/>
              <rect x="7" y="25" width="5" height="10" rx="2.5" fill="#0891b2"/>
              <rect x="52" y="25" width="5" height="10" rx="2.5" fill="#0891b2"/>
              <path d="M20 46H44L47 56H17L20 46Z" fill="#0e131d" stroke="#22d3ee" stroke-width="2"/>
            </svg>
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:18px;color:#ffffff;">Robozinho Inteligente Blubeck</h2>
              <span id="roboStatusPill" style="font-size:11px;font-family:monospace;padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.16);color:#34d399;border:1px solid rgba(16,185,129,0.4);">Online · Pronto para executar</span>
            </div>
            <p style="margin:4px 0 0 0;font-size:12px;color:#94a3b8;">Descreva com suas palavras o que quer fazer neste gerenciamento (cadastrar pessoa, registrar pagamento, estoque, evento ou pedir ajuda). Sem códigos — tudo aparece na tela principal!</p>
          </div>
        </div>
      </div>

      <div class="scroll-strip" style="margin-bottom:12px;">
        <button type="button" class="robo-chip" data-cmd="Cadastrar nova pessoa participante: Ana Paula, telefone 11 99888-7766, ingresso VIP pago R$ 150,00" style="padding:7px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#e2e8f0;font-size:11px;white-space:nowrap;cursor:pointer;">+ Cadastrar Pessoa por Voz/Texto</button>
        <button type="button" class="robo-chip" data-cmd="Lançar pagamento recebido via PIX de R$ 250,00 referente a reserva confirmada" style="padding:7px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#e2e8f0;font-size:11px;white-space:nowrap;cursor:pointer;">+ Lançar Pagamento PIX</button>
        <button type="button" class="robo-chip" data-cmd="Registrar entrada no estoque: 40 unidades de Kit Evento Premium valor unitário R$ 45,00" style="padding:7px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#e2e8f0;font-size:11px;white-space:nowrap;cursor:pointer;">+ Registrar Estoque</button>
        <button type="button" class="robo-chip" data-cmd="Me explique como funciona este painel e faça um resumo do que já temos cadastrado aqui" style="padding:7px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#e2e8f0;font-size:11px;white-space:nowrap;cursor:pointer;">Ajuda &amp; Resumo</button>
      </div>

      <div id="roboChatFeed" style="max-height:210px;overflow-y:auto;display:grid;gap:8px;margin-bottom:12px;padding:10px;border-radius:10px;background:#07090e;border:1px solid #1e293b;">
        <div style="font-size:12px;color:#cbd5e1;line-height:1.5;">
          <strong style="color:${safeAccent};">Robozinho:</strong> Olá! Estou conectado ao gerenciamento de <strong>${safeTitle}</strong>. Pode descrever o que precisa cadastrar, organizar ou atualizar que eu executo e exibo na tela para você.
        </div>
      </div>

      <form id="roboForm" style="display:flex;flex-wrap:wrap;gap:8px;">
        <input id="roboInput" required placeholder="Ex.: Cadastre João Silva no evento, ou registre 20 ingressos no estoque por R$ 80..." style="flex:1;min-width:220px;padding:11px 13px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
        <button type="submit" id="roboSubmitBtn" style="padding:11px 18px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;">Pedir ao Robozinho</button>
      </form>
    </section>

    <!-- Módulos / Seções do Link -->
    <div id="siteSectionsGrid" style="margin-top:26px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;">
      ${sectionsHtml}
    </div>

    ${storeHtml}
    ${documentHtml}

    <!-- PAINEL DE GERENCIAMENTO NA TELA PRINCIPAL -->
    <section id="painel-gerenciamento" style="margin-top:30px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:24px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0 0 4px 0;font-size:20px;color:#ffffff;">Painel de Gerenciamento &amp; Operações na Tela Principal</h2>
          <p style="margin:0;font-size:12px;color:#94a3b8;">Tudo o que você pede para a IA ou lança abaixo aparece imediatamente aqui. Faça Login de Gerenciamento para editar status ou remover itens.</p>
        </div>
        <span id="managerActiveBadge" style="font-size:11px;font-family:monospace;padding:5px 10px;border-radius:6px;background:#07090e;border:1px solid #1e293b;color:#94a3b8;">Modo Visualização · Faça Login abaixo para Editar</span>
      </div>

      <form id="mgmtRecordForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
        <select name="category" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;">
          <option value="Pagamentos & Caixa">Pagamentos &amp; Caixa</option>
          <option value="Eventos & Ingressos">Eventos &amp; Ingressos</option>
          <option value="Estoque & Produtos">Estoque &amp; Produtos</option>
          <option value="Cadastros & Clientes">Cadastros &amp; Clientes</option>
          <option value="Atendimento & Agenda">Atendimento &amp; Agenda</option>
          <option value="Banco de Dados Evento">Banco de Dados Evento</option>
        </select>
        <input name="title" required placeholder="Descrição da operação / item" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
        <input name="reference" placeholder="Referência / Lote / Setor" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
        <input name="amount" placeholder="Qtd ou Valor (ex: R$ 150,00)" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
        <select name="status" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;">
          <option value="Ativo">Ativo</option>
          <option value="Pago">Pago</option>
          <option value="Pendente">Pendente</option>
          <option value="Concluído">Concluído</option>
        </select>
        <button type="submit" style="padding:10px 16px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:13px;cursor:pointer;">Lançar no Painel</button>
      </form>
      <p id="mgmtMsg" style="margin:0 0 12px 0;font-size:12px;color:#34d399;"></p>
      <div id="mgmtList" style="display:grid;gap:8px;font-size:13px;color:#cbd5e1;">Carregando operações...</div>
    </section>

    ${formHtml}

    <!-- PESSOAS CADASTRADAS & FORMULÁRIOS NA TELA PRINCIPAL -->
    <section id="cadastros-visiveis" style="margin-top:26px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:24px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
        <div>
          <h2 style="margin:0 0 4px 0;font-size:19px;color:#ffffff;">Pessoas Cadastradas &amp; Formulários Enviados</h2>
          <p style="margin:0;font-size:12px;color:#94a3b8;">Todos os cadastros realizados no formulário ou pelo Robozinho aparecem em tempo real aqui na tela principal.</p>
        </div>
        <button type="button" id="refreshOverviewBtn" style="padding:7px 12px;border-radius:8px;border:1px solid #334155;background:#07090e;color:#cbd5e1;font-size:12px;cursor:pointer;">Atualizar Lista</button>
      </div>
      <div id="liveLeadsList" style="display:grid;gap:8px;font-size:13px;color:#cbd5e1;">Carregando cadastros...</div>
      <div id="liveOrdersWrap" style="margin-top:18px;display:none;">
        <h3 style="margin:0 0 10px 0;font-size:15px;color:#34d399;">Pedidos Registrados</h3>
        <div id="liveOrdersList" style="display:grid;gap:8px;font-size:13px;color:#cbd5e1;"></div>
      </div>
    </section>

    <!-- PORTAL DE LOGIN PADRÃO DE GERENCIAMENTO -->
    <section id="portal-acesso" style="margin-top:28px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px;">
      <div style="background:#0e131d;border:1px solid #0e7490;border-radius:14px;padding:22px;">
        <h3 style="margin:0 0 6px 0;font-size:18px;color:#ffffff;">Login Padrão de Gerenciamento</h3>
        <p style="margin:0 0 12px 0;font-size:12px;color:#94a3b8;">Entre com o login padrão deste link (<strong style="color:#67e8f9;">${safeManagerEmail}</strong>) ou use sua <strong style="color:#67e8f9;">Senha Master Blubeck</strong> (digitando <code>master</code> no campo de e-mail) para liberar edição e exclusão.</p>
        <form id="memberLoginForm" style="display:grid;gap:10px;">
          <input name="email" type="text" required value="${safeManagerEmail}" placeholder="E-mail padrão ou master" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="password" type="password" required placeholder="Senha do Gerenciamento ou Senha Master" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <button type="submit" style="padding:11px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:14px;cursor:pointer;">Entrar e Liberar Gerenciamento</button>
          <p id="memberLoginMsg" style="margin:0;font-size:12px;color:#34d399;"></p>
        </form>
        <button type="button" id="memberLogoutBtn" style="display:none;margin-top:10px;padding:8px 12px;border-radius:8px;border:1px solid #334155;background:#07090e;color:#e2e8f0;font-size:12px;cursor:pointer;">Sair do Modo Gerente</button>
      </div>

      <div style="background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:22px;">
        <h3 style="margin:0 0 6px 0;font-size:18px;color:#ffffff;">Cadastrar Novo Operador</h3>
        <p style="margin:0 0 12px 0;font-size:12px;color:#94a3b8;">Crie outro login de operador, membro ou gestor vinculado a ${safeSubdomain}.blubeck.app.</p>
        <form id="memberRegForm" style="display:grid;gap:10px;">
          <input name="name" required placeholder="Nome completo" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="email" type="email" required placeholder="E-mail do operador" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="password" type="password" required minlength="6" placeholder="Crie uma senha (mín. 6)" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <button type="submit" style="padding:11px;border-radius:8px;border:none;background:#2563eb;color:#ffffff;font-weight:700;font-size:14px;cursor:pointer;">Cadastrar Operador</button>
          <p id="memberRegMsg" style="margin:0;font-size:12px;color:#34d399;"></p>
        </form>
      </div>
    </section>

    </div><!-- end mainSiteView -->

    <footer style="margin-top:44px;padding-top:20px;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
      ${safeFooter}
    </footer>
  </div>

  <script>
    (function() {
      var slug = '${safeSlug}';
      var managerToken = '';
      var managerName = '';
      var isManager = false;
      var latestOverview = { records: [], leads: [], orders: [] };
      var activeView = (new URLSearchParams(window.location.search).get('painel') === '1') ? 'dashboard' : 'main';

      function authHeaders() {
        var h = { 'Content-Type': 'application/json' };
        if (managerToken) h['X-Blubeck-Site-Token'] = managerToken;
        return h;
      }

      function statusColor(status) {
        var s = String(status || '').toLowerCase();
        if (s === 'pago' || s === 'concluído' || s === 'concluido') return { bg: 'rgba(16,185,129,0.16)', fg: '#34d399', br: 'rgba(16,185,129,0.4)' };
        if (s === 'pendente' || s === 'solicitado') return { bg: 'rgba(245,158,11,0.16)', fg: '#fbbf24', br: 'rgba(245,158,11,0.4)' };
        return { bg: 'rgba(6,182,212,0.16)', fg: '#22d3ee', br: 'rgba(6,182,212,0.4)' };
      }

      function appendRoboMessage(sender, text, badges) {
        var feed = document.getElementById('roboChatFeed');
        if (!feed) return;
        var item = document.createElement('div');
        item.style.cssText = 'font-size:12px;line-height:1.5;padding:8px 10px;border-radius:8px;background:' + (sender === 'user' ? '#0e131d' : 'rgba(8,145,178,0.08)') + ';border:1px solid ' + (sender === 'user' ? '#1e293b' : 'rgba(34,211,238,0.28)') + ';color:#e2e8f0;';
        var strong = document.createElement('strong');
        strong.style.color = sender === 'user' ? '#fbbf24' : '${safeAccent}';
        strong.textContent = sender === 'user' ? 'Você: ' : 'Robozinho: ';
        var span = document.createElement('span');
        span.textContent = text;
        item.appendChild(strong);
        item.appendChild(span);
        if (Array.isArray(badges) && badges.length > 0) {
          var badgeRow = document.createElement('div');
          badgeRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;';
          badges.forEach(function(b) {
            var pill = document.createElement('span');
            pill.style.cssText = 'font-size:10px;font-family:monospace;padding:2px 7px;border-radius:999px;background:rgba(16,185,129,0.16);color:#34d399;border:1px solid rgba(16,185,129,0.35);';
            pill.textContent = b;
            badgeRow.appendChild(pill);
          });
          item.appendChild(badgeRow);
        }
        feed.appendChild(item);
        feed.scrollTop = feed.scrollHeight;
      }

      function renderSections(sections) {
        var grid = document.getElementById('siteSectionsGrid');
        if (!grid || !Array.isArray(sections)) return;
        grid.innerHTML = '';
        sections.forEach(function(s) {
          var card = document.createElement('div');
          card.style.cssText = 'background:#0e131d;border:1px solid #1e293b;border-radius:12px;padding:20px;';
          var h3 = document.createElement('h3');
          h3.style.cssText = 'margin:0 0 8px 0;font-size:17px;color:#ffffff;';
          h3.textContent = s.heading || '';
          var p = document.createElement('p');
          p.style.cssText = 'margin:0;font-size:14px;line-height:1.6;color:#94a3b8;';
          p.textContent = s.body || '';
          card.appendChild(h3);
          card.appendChild(p);
          grid.appendChild(card);
        });
      }

      function renderManagementRecords(records) {
        var box = document.getElementById('mgmtList');
        var cnt = document.getElementById('countMgmt');
        if (cnt) cnt.textContent = String(records.length);
        if (!box) return;
        box.innerHTML = '';
        if (!records.length) {
          var empty = document.createElement('div');
          empty.style.color = '#64748b';
          empty.textContent = 'Nenhum lançamento operacional ainda. Use o formulário acima ou peça ao Robozinho.';
          box.appendChild(empty);
          return;
        }
        records.forEach(function(rec) {
          var card = document.createElement('div');
          card.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;border-radius:10px;background:#07090e;border:1px solid #1e293b;';
          var left = document.createElement('div');
          left.style.minWidth = '200px';
          var topLine = document.createElement('div');
          var cat = document.createElement('span');
          cat.style.cssText = 'font-size:10px;font-family:monospace;color:${safeAccent};margin-right:8px;';
          cat.textContent = '[' + (rec.category || 'Geral') + ']';
          var ttl = document.createElement('strong');
          ttl.style.color = '#ffffff';
          ttl.textContent = rec.title || '';
          topLine.appendChild(cat);
          topLine.appendChild(ttl);
          left.appendChild(topLine);
          if (rec.reference) {
            var ref = document.createElement('div');
            ref.style.cssText = 'font-size:11px;color:#94a3b8;margin-top:3px;';
            ref.textContent = rec.reference;
            left.appendChild(ref);
          }

          var right = document.createElement('div');
          right.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;';
          if (rec.amount) {
            var amt = document.createElement('span');
            amt.style.cssText = 'font-family:monospace;font-size:12px;color:#34d399;font-weight:700;';
            amt.textContent = rec.amount;
            right.appendChild(amt);
          }
          var sc = statusColor(rec.status);
          var badge = document.createElement('span');
          badge.style.cssText = 'font-size:11px;font-family:monospace;padding:3px 8px;border-radius:999px;background:' + sc.bg + ';color:' + sc.fg + ';border:1px solid ' + sc.br + ';';
          badge.textContent = rec.status || 'Ativo';
          right.appendChild(badge);

          if (isManager) {
            var payBtn = document.createElement('button');
            payBtn.type = 'button';
            payBtn.textContent = 'Pago';
            payBtn.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #10b981;background:transparent;color:#34d399;font-size:11px;cursor:pointer;';
            payBtn.onclick = function() { updateRecordStatus(rec.id, 'Pago'); };

            var doneBtn = document.createElement('button');
            doneBtn.type = 'button';
            doneBtn.textContent = 'Concluir';
            doneBtn.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #38bdf8;background:transparent;color:#38bdf8;font-size:11px;cursor:pointer;';
            doneBtn.onclick = function() { updateRecordStatus(rec.id, 'Concluído'); };

            var delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.textContent = 'Excluir';
            delBtn.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #fb7185;background:transparent;color:#fb7185;font-size:11px;cursor:pointer;';
            delBtn.onclick = function() { deleteRecord(rec.id); };

            right.appendChild(payBtn);
            right.appendChild(doneBtn);
            right.appendChild(delBtn);
          }

          card.appendChild(left);
          card.appendChild(right);
          box.appendChild(card);
        });
      }

      function renderLeads(leads) {
        var box = document.getElementById('liveLeadsList');
        var cnt = document.getElementById('countLeads');
        if (cnt) cnt.textContent = String(leads.length);
        if (!box) return;
        box.innerHTML = '';
        if (!leads.length) {
          var empty = document.createElement('div');
          empty.style.color = '#64748b';
          empty.textContent = 'Nenhum cadastro enviado ainda. Preencha o formulário acima ou peça ao Robozinho para cadastrar alguém.';
          box.appendChild(empty);
          return;
        }
        leads.forEach(function(lead) {
          var card = document.createElement('div');
          card.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:10px;background:#07090e;border:1px solid #1e293b;';
          var left = document.createElement('div');
          var nm = document.createElement('div');
          nm.style.cssText = 'font-weight:700;color:#ffffff;font-size:14px;';
          nm.textContent = lead.name || '';
          left.appendChild(nm);
          if (lead.extraField) {
            var ext = document.createElement('div');
            ext.style.cssText = 'font-size:12px;color:#67e8f9;margin-top:2px;';
            ext.textContent = lead.extraField;
            left.appendChild(ext);
          }
          var meta = document.createElement('div');
          meta.style.cssText = 'font-size:11px;color:#94a3b8;margin-top:3px;';
          meta.textContent = [lead.email, lead.phone].filter(Boolean).join(' · ');
          left.appendChild(meta);
          if (lead.notes) {
            var nt = document.createElement('div');
            nt.style.cssText = 'font-size:12px;color:#cbd5e1;margin-top:4px;';
            nt.textContent = lead.notes;
            left.appendChild(nt);
          }

          var right = document.createElement('div');
          right.style.cssText = 'display:flex;align-items:center;gap:8px;';
          var dt = document.createElement('span');
          dt.style.cssText = 'font-size:11px;font-family:monospace;color:#64748b;';
          dt.textContent = lead.createdAt ? new Date(lead.createdAt).toLocaleString('pt-BR') : '';
          right.appendChild(dt);

          if (isManager) {
            var delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.textContent = 'Remover';
            delBtn.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #fb7185;background:transparent;color:#fb7185;font-size:11px;cursor:pointer;';
            delBtn.onclick = function() { deleteLead(lead.id); };
            right.appendChild(delBtn);
          }

          card.appendChild(left);
          card.appendChild(right);
          box.appendChild(card);
        });
      }

      function renderOrders(orders) {
        var wrap = document.getElementById('liveOrdersWrap');
        var box = document.getElementById('liveOrdersList');
        var cnt = document.getElementById('countOrders');
        if (cnt) cnt.textContent = String(orders.length);
        if (!wrap || !box) return;
        if (!orders.length) {
          wrap.style.display = 'none';
          return;
        }
        wrap.style.display = 'block';
        box.innerHTML = '';
        orders.forEach(function(ord) {
          var card = document.createElement('div');
          card.style.cssText = 'padding:12px 14px;border-radius:10px;background:#07090e;border:1px solid rgba(16,185,129,0.35);';
          var row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;gap:8px;font-weight:700;color:#ffffff;';
          var nameSpan = document.createElement('span');
          nameSpan.textContent = ord.buyerName + ' · ' + ((ord.totalCents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
          var recSpan = document.createElement('span');
          recSpan.style.cssText = 'font-family:monospace;font-size:11px;color:#22d3ee;';
          recSpan.textContent = ord.receiptCode || '';
          row.appendChild(nameSpan);
          row.appendChild(recSpan);
          card.appendChild(row);
          if (Array.isArray(ord.items)) {
            var itemsDiv = document.createElement('div');
            itemsDiv.style.cssText = 'font-size:12px;color:#94a3b8;margin-top:4px;';
            itemsDiv.textContent = ord.items.map(function(it) { return it.qty + 'x ' + it.name; }).join(', ');
            card.appendChild(itemsDiv);
          }
          box.appendChild(card);
        });
      }

      function parseBrlCentsFromText(txt) {
        var str = String(txt || '');
        var m = str.match(/R\$\s*([\d.]+),(\d{2})/i) || str.match(/([\d.]+),(\d{2})/);
        if (!m) return 0;
        var whole = Number(String(m[1]).replace(/\./g, '')) || 0;
        var dec = Number(m[2]) || 0;
        return whole * 100 + dec;
      }

      function switchView(nextView) {
        activeView = nextView === 'dashboard' ? 'dashboard' : 'main';
        var dashEl = document.getElementById('dashboardControleView');
        var mainEl = document.getElementById('mainSiteView');
        var tabMainBtn = document.getElementById('tabMainBtn');
        var tabDashBtn = document.getElementById('tabDashBtn');
        if (dashEl) dashEl.style.display = activeView === 'dashboard' ? 'block' : 'none';
        if (mainEl) mainEl.style.display = activeView === 'dashboard' ? 'none' : 'block';
        if (tabMainBtn) {
          tabMainBtn.style.background = activeView === 'main' ? '${safeAccent}' : '#0e131d';
          tabMainBtn.style.color = activeView === 'main' ? '#07090e' : '#e2e8f0';
          tabMainBtn.style.borderColor = activeView === 'main' ? '${safeAccent}' : '#334155';
        }
        if (tabDashBtn) {
          tabDashBtn.style.background = activeView === 'dashboard' ? '#10b981' : '#0e131d';
          tabDashBtn.style.color = activeView === 'dashboard' ? '#052e16' : '#34d399';
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      function renderDashboard() {
        var recs = Array.isArray(latestOverview.records) ? latestOverview.records : [];
        var lds = Array.isArray(latestOverview.leads) ? latestOverview.leads : [];
        var ords = Array.isArray(latestOverview.orders) ? latestOverview.orders : [];

        var doneCount = 0;
        var pendingCount = 0;
        var totalCents = 0;
        var catMap = {};
        recs.forEach(function(r) {
          var st = String(r.status || '').toLowerCase();
          if (st === 'pago' || st === 'concluído' || st === 'concluido') doneCount += 1;
          else pendingCount += 1;
          totalCents += parseBrlCentsFromText(r.amount);
          var c = r.category || 'Geral';
          catMap[c] = (catMap[c] || 0) + 1;
        });
        ords.forEach(function(o) {
          totalCents += Number(o.totalCents || 0);
        });

        var kpiTotal = document.getElementById('dashKpiTotal');
        var kpiDone = document.getElementById('dashKpiDone');
        var kpiPending = document.getElementById('dashKpiPending');
        var kpiLeads = document.getElementById('dashKpiLeads');
        var kpiRev = document.getElementById('dashKpiRevenue');
        if (kpiTotal) kpiTotal.textContent = String(recs.length);
        if (kpiDone) kpiDone.textContent = String(doneCount);
        if (kpiPending) kpiPending.textContent = String(pendingCount);
        if (kpiLeads) kpiLeads.textContent = String(lds.length);
        if (kpiRev) kpiRev.textContent = (totalCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        var authPill = document.getElementById('dashAuthPill');
        var quickLogin = document.getElementById('dashQuickLoginBox');
        if (authPill) {
          if (isManager) {
            authPill.style.borderColor = '#10b981';
            authPill.style.color = '#34d399';
            authPill.textContent = 'Controle Total Ativo: ' + (managerName || 'Gestor');
          } else {
            authPill.style.borderColor = '#f59e0b';
            authPill.style.color = '#fbbf24';
            authPill.textContent = 'Visualização · Entre abaixo para editar';
          }
        }
        if (quickLogin) quickLogin.style.display = isManager ? 'none' : 'block';

        var barsEl = document.getElementById('dashCategoryBars');
        if (barsEl) {
          barsEl.textContent = '';
          var keys = Object.keys(catMap);
          if (!keys.length) {
            var emptyCat = document.createElement('div');
            emptyCat.style.color = '#64748b';
            emptyCat.textContent = 'Sem categorias registradas ainda.';
            barsEl.appendChild(emptyCat);
          } else {
            keys.forEach(function(k) {
              var count = catMap[k];
              var pct = Math.max(8, Math.round((count / Math.max(1, recs.length)) * 100));
              var row = document.createElement('div');
              var hdr = document.createElement('div');
              hdr.style.cssText = 'display:flex;justify-content:space-between;margin-bottom:4px;color:#cbd5e1;';
              var nSpan = document.createElement('span');
              nSpan.textContent = k;
              var cSpan = document.createElement('span');
              cSpan.style.fontFamily = 'monospace';
              cSpan.style.color = '${safeAccent}';
              cSpan.textContent = String(count);
              hdr.appendChild(nSpan);
              hdr.appendChild(cSpan);
              var track = document.createElement('div');
              track.style.cssText = 'height:7px;border-radius:999px;background:#07090e;overflow:hidden;';
              var fill = document.createElement('div');
              fill.style.cssText = 'height:100%;border-radius:999px;background:' + '${safeAccent}' + ';width:' + pct + '%;';
              track.appendChild(fill);
              row.appendChild(hdr);
              row.appendChild(track);
              barsEl.appendChild(row);
            });
          }
        }

        var searchEl = document.getElementById('dashSearchInput');
        var filterEl = document.getElementById('dashStatusFilter');
        var q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
        var statusFilter = filterEl ? String(filterEl.value || 'Todos') : 'Todos';

        var filteredRecs = recs.filter(function(r) {
          if (statusFilter !== 'Todos' && String(r.status || '') !== statusFilter) return false;
          if (!q) return true;
          return [r.title, r.category, r.reference, r.amount, r.status].join(' ').toLowerCase().indexOf(q) !== -1;
        });

        var opsEl = document.getElementById('dashOpsList');
        if (opsEl) {
          opsEl.textContent = '';
          if (!filteredRecs.length) {
            var emptyOp = document.createElement('div');
            emptyOp.style.cssText = 'font-size:12px;color:#64748b;';
            emptyOp.textContent = 'Nenhuma operação encontrada para este filtro.';
            opsEl.appendChild(emptyOp);
          } else {
            filteredRecs.forEach(function(rec) {
              var card = document.createElement('div');
              card.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:11px 13px;border-radius:10px;background:#07090e;border:1px solid #1e293b;';
              var left = document.createElement('div');
              var catSpan = document.createElement('span');
              catSpan.style.cssText = 'font-size:10px;font-family:monospace;color:${safeAccent};margin-right:8px;';
              catSpan.textContent = '[' + (rec.category || 'Geral') + ']';
              var ttl = document.createElement('strong');
              ttl.style.cssText = 'font-size:13px;color:#ffffff;';
              ttl.textContent = rec.title || '';
              left.appendChild(catSpan);
              left.appendChild(ttl);
              if (rec.reference) {
                var rf = document.createElement('div');
                rf.style.cssText = 'font-size:11px;color:#94a3b8;margin-top:2px;';
                rf.textContent = rec.reference;
                left.appendChild(rf);
              }

              var right = document.createElement('div');
              right.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;';
              if (rec.amount) {
                var amt = document.createElement('span');
                amt.style.cssText = 'font-family:monospace;font-size:12px;color:#34d399;font-weight:700;';
                amt.textContent = rec.amount;
                right.appendChild(amt);
              }
              var sc = statusColor(rec.status);
              var stBadge = document.createElement('span');
              stBadge.style.cssText = 'font-size:11px;font-family:monospace;padding:2px 8px;border-radius:999px;background:' + sc.bg + ';color:' + sc.fg + ';border:1px solid ' + sc.br + ';';
              stBadge.textContent = rec.status || 'Ativo';
              right.appendChild(stBadge);

              if (isManager) {
                var b1 = document.createElement('button');
                b1.type = 'button';
                b1.textContent = 'Pago';
                b1.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #10b981;background:transparent;color:#34d399;font-size:11px;cursor:pointer;';
                b1.onclick = function() { updateRecordStatus(rec.id, 'Pago'); };
                var b2 = document.createElement('button');
                b2.type = 'button';
                b2.textContent = 'Concluir';
                b2.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #38bdf8;background:transparent;color:#38bdf8;font-size:11px;cursor:pointer;';
                b2.onclick = function() { updateRecordStatus(rec.id, 'Concluído'); };
                var b3 = document.createElement('button');
                b3.type = 'button';
                b3.textContent = 'Excluir';
                b3.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #fb7185;background:transparent;color:#fb7185;font-size:11px;cursor:pointer;';
                b3.onclick = function() { deleteRecord(rec.id); };
                right.appendChild(b1);
                right.appendChild(b2);
                right.appendChild(b3);
              }
              card.appendChild(left);
              card.appendChild(right);
              opsEl.appendChild(card);
            });
          }
        }

        var filteredLeads = lds.filter(function(l) {
          if (!q) return true;
          return [l.name, l.email, l.phone, l.extraField, l.notes].join(' ').toLowerCase().indexOf(q) !== -1;
        });
        var dLeadsEl = document.getElementById('dashLeadsList');
        if (dLeadsEl) {
          dLeadsEl.textContent = '';
          if (!filteredLeads.length) {
            var empL = document.createElement('div');
            empL.style.cssText = 'font-size:12px;color:#64748b;';
            empL.textContent = 'Nenhum cadastro encontrado para este filtro.';
            dLeadsEl.appendChild(empL);
          } else {
            filteredLeads.forEach(function(lead) {
              var lc = document.createElement('div');
              lc.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;background:#07090e;border:1px solid #1e293b;font-size:12px;';
              var info = document.createElement('div');
              var nm = document.createElement('strong');
              nm.style.color = '#ffffff';
              nm.textContent = lead.name || '';
              var dt = document.createElement('span');
              dt.style.cssText = 'color:#94a3b8;margin-left:8px;';
              dt.textContent = [lead.extraField, lead.email, lead.phone].filter(Boolean).join(' · ');
              info.appendChild(nm);
              info.appendChild(dt);
              lc.appendChild(info);
              if (isManager) {
                var rmL = document.createElement('button');
                rmL.type = 'button';
                rmL.textContent = 'Remover';
                rmL.style.cssText = 'padding:4px 8px;border-radius:6px;border:1px solid #fb7185;background:transparent;color:#fb7185;font-size:11px;cursor:pointer;';
                rmL.onclick = function() { deleteLead(lead.id); };
                lc.appendChild(rmL);
              }
              dLeadsEl.appendChild(lc);
            });
          }
        }
      }

      function applyOverview(data) {
        if (!data) return;
        latestOverview = data;
        isManager = Boolean(data.isManager);
        var badge = document.getElementById('managerActiveBadge');
        var logoutBtn = document.getElementById('memberLogoutBtn');
        if (badge) {
          if (isManager) {
            badge.style.borderColor = '#10b981';
            badge.style.color = '#34d399';
            badge.textContent = 'Gestor Conectado: ' + (managerName || 'Gerenciamento Liberado');
          } else {
            badge.style.borderColor = '#1e293b';
            badge.style.color = '#94a3b8';
            badge.textContent = 'Modo Visualização · Faça Login abaixo para Editar';
          }
        }
        if (logoutBtn) logoutBtn.style.display = isManager ? 'inline-block' : 'none';
        if (data.site) {
          var tEl = document.getElementById('siteTitleText');
          var sEl = document.getElementById('siteSubtitleText');
          var topT = document.getElementById('topBarTitle');
          var dashN = document.getElementById('dashSiteName');
          var mTitle = document.getElementById('dashMetaTitle');
          var mSub = document.getElementById('dashMetaSubtitle');
          if (tEl && data.site.title) tEl.textContent = data.site.title;
          if (topT && data.site.title) topT.textContent = data.site.title;
          if (dashN && data.site.title) dashN.textContent = data.site.title;
          if (sEl && data.site.subtitle) sEl.textContent = data.site.subtitle;
          if (mTitle && data.site.title && document.activeElement !== mTitle) mTitle.value = data.site.title;
          if (mSub && data.site.subtitle && document.activeElement !== mSub) mSub.value = data.site.subtitle;
          if (Array.isArray(data.site.sections)) renderSections(data.site.sections);
        }
        renderManagementRecords(Array.isArray(data.records) ? data.records : []);
        renderLeads(Array.isArray(data.leads) ? data.leads : []);
        renderOrders(Array.isArray(data.orders) ? data.orders : []);
        renderDashboard();
      }

      async function refreshOverview() {
        try {
          var headers = {};
          if (managerToken) headers['X-Blubeck-Site-Token'] = managerToken;
          var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/overview', { headers: headers });
          if (!res.ok) return;
          var data = await res.json();
          applyOverview(data);
        } catch (err) {
          // Ignore transient polling error
        }
      }

      async function updateRecordStatus(id, newStatus) {
        try {
          var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/management-records/' + encodeURIComponent(id), {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({ status: newStatus })
          });
          if (res.ok) refreshOverview();
        } catch (err) {}
      }

      async function deleteRecord(id) {
        try {
          var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/management-records/' + encodeURIComponent(id), {
            method: 'DELETE',
            headers: authHeaders()
          });
          if (res.ok) refreshOverview();
        } catch (err) {}
      }

      async function deleteLead(id) {
        try {
          var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/leads/' + encodeURIComponent(id), {
            method: 'DELETE',
            headers: authHeaders()
          });
          if (res.ok) refreshOverview();
        } catch (err) {}
      }

      var refreshBtn = document.getElementById('refreshOverviewBtn');
      if (refreshBtn) refreshBtn.addEventListener('click', refreshOverview);

      // Management form submission
      var mgmtForm = document.getElementById('mgmtRecordForm');
      if (mgmtForm) {
        mgmtForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msg = document.getElementById('mgmtMsg');
          msg.style.color = '#94a3b8';
          msg.textContent = 'Salvando lançamento...';
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/management-records', {
              method: 'POST',
              headers: authHeaders(),
              body: JSON.stringify({
                category: fd.get('category'),
                title: fd.get('title'),
                reference: fd.get('reference'),
                amount: fd.get('amount'),
                status: fd.get('status')
              })
            });
            var data = await res.json();
            if (!res.ok) { msg.style.color = '#fb7185'; msg.textContent = data.error || 'Erro ao salvar.'; return; }
            msg.style.color = '#34d399';
            msg.textContent = 'Lançamento salvo e visível na tela principal!';
            e.target.reset();
            refreshOverview();
          } catch (err) {
            msg.style.color = '#fb7185';
            msg.textContent = 'Erro de conexão.';
          }
        });
      }

      // Lead / Signup form submission
      var leadForm = document.getElementById('leadForm');
      if (leadForm) {
        leadForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('leadMsg');
          msgEl.style.color = '#94a3b8';
          msgEl.textContent = 'Enviando registro...';
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/leads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: fd.get('name'),
                email: fd.get('email'),
                phone: fd.get('phone'),
                extraField: fd.get('extraField'),
                notes: fd.get('notes')
              })
            });
            var data = await res.json();
            if (!res.ok) {
              msgEl.style.color = '#fb7185';
              msgEl.textContent = data.error || 'Erro ao enviar.';
              return;
            }
            msgEl.style.color = '#34d399';
            msgEl.textContent = 'Cadastro registrado e já visível na tela principal!';
            e.target.reset();
            refreshOverview();
          } catch (err) {
            msgEl.style.color = '#fb7185';
            msgEl.textContent = 'Erro de conexão.';
          }
        });
      }

      // Robozinho AI Assistant
      async function sendRoboCommand(text) {
        var clean = String(text || '').trim();
        if (!clean) return;
        var avatar = document.getElementById('roboAvatarWrap');
        var statusPill = document.getElementById('roboStatusPill');
        var btn = document.getElementById('roboSubmitBtn');
        var input = document.getElementById('roboInput');
        appendRoboMessage('user', clean);
        if (input) input.value = '';
        if (avatar) avatar.classList.add('thinking');
        if (statusPill) {
          statusPill.textContent = 'Robozinho executando pedido...';
          statusPill.style.color = '#22d3ee';
        }
        if (btn) btn.disabled = true;

        try {
          var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/ai-assist', {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ message: clean })
          });
          var data = await res.json();
          if (!res.ok) {
            appendRoboMessage('bot', data.error || 'Não consegui processar agora. Tente novamente.');
          } else {
            appendRoboMessage('bot', data.reply || 'Pronto!', data.executedActions || []);
            if (data.overview) applyOverview(data.overview);
            else refreshOverview();
          }
        } catch (err) {
          appendRoboMessage('bot', 'Erro de conexão ao falar com o Robozinho.');
        } finally {
          if (avatar) avatar.classList.remove('thinking');
          if (statusPill) {
            statusPill.textContent = 'Online · Pronto para executar';
            statusPill.style.color = '#34d399';
          }
          if (btn) btn.disabled = false;
        }
      }

      var roboForm = document.getElementById('roboForm');
      if (roboForm) {
        roboForm.addEventListener('submit', function(e) {
          e.preventDefault();
          var input = document.getElementById('roboInput');
          if (input) sendRoboCommand(input.value);
        });
      }
      document.querySelectorAll('.robo-chip').forEach(function(chip) {
        chip.addEventListener('click', function() {
          var cmd = chip.getAttribute('data-cmd') || '';
          var input = document.getElementById('roboInput');
          if (input) {
            input.value = cmd;
            input.focus();
          }
        });
      });

      // Member / Manager Login & Registration
      var regForm = document.getElementById('memberRegForm');
      if (regForm) {
        regForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('memberRegMsg');
          msgEl.style.color = '#94a3b8';
          msgEl.textContent = 'Criando conta...';
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/member-register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password') })
            });
            var data = await res.json();
            if (!res.ok) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Erro ao cadastrar.'; return; }
            msgEl.style.color = '#34d399';
            msgEl.textContent = 'Operador cadastrado! Já pode entrar ao lado.';
            e.target.reset();
            refreshOverview();
          } catch (err) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
        });
      }

      var loginForm = document.getElementById('memberLoginForm');
      if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('memberLoginMsg');
          msgEl.style.color = '#94a3b8';
          msgEl.textContent = 'Autenticando...';
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/member-login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') })
            });
            var data = await res.json();
            if (!res.ok) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Credenciais inválidas.'; return; }
            managerToken = data.token || '';
            managerName = (data.member && data.member.name) || 'Gerente';
            msgEl.style.color = '#34d399';
            msgEl.textContent = 'Bem-vindo(a), ' + managerName + '! Edição e exclusão liberadas em todo o painel.';
            var mgmtSection = document.getElementById('painel-gerenciamento');
            if (mgmtSection) mgmtSection.style.borderColor = '${safeAccent}';
            refreshOverview();
          } catch (err) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
        });
      }

      var logoutBtn = document.getElementById('memberLogoutBtn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
          managerToken = '';
          managerName = '';
          isManager = false;
          var msgEl = document.getElementById('memberLoginMsg');
          if (msgEl) msgEl.textContent = '';
          refreshOverview();
        });
      }

      // Store Cart & Order handlers (if present)
      var orderForm = document.getElementById('orderForm');
      if (orderForm) {
        var cart = [];
        function formatMoney(cents) {
          return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }
        function renderCart() {
          var box = document.getElementById('cartItems');
          var totalEl = document.getElementById('cartTotal');
          if (!box || !totalEl) return;
          if (!cart.length) {
            box.textContent = 'Seu carrinho está vazio. Clique em "Adicionar" em qualquer produto acima.';
            totalEl.textContent = 'Total: R$ 0,00';
            return;
          }
          box.innerHTML = '';
          var total = 0;
          cart.forEach(function(item, idx) {
            total += item.priceCents * item.qty;
            var row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #1e293b;';
            var label = document.createElement('span');
            label.textContent = item.qty + 'x ' + item.name + ' (' + formatMoney(item.priceCents * item.qty) + ')';
            var rm = document.createElement('button');
            rm.type = 'button';
            rm.textContent = 'Remover';
            rm.style.cssText = 'background:#1e293b;color:#f8fafc;border:none;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer;';
            rm.onclick = function() { cart.splice(idx, 1); renderCart(); };
            row.appendChild(label);
            row.appendChild(rm);
            box.appendChild(row);
          });
          totalEl.textContent = 'Total: ' + formatMoney(total);
        }
        document.querySelectorAll('.add-cart-btn').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var id = btn.getAttribute('data-add-id');
            var name = btn.getAttribute('data-add-name');
            var priceCents = Number(btn.getAttribute('data-add-price') || 0);
            var existing = cart.find(function(c) { return c.productId === id; });
            if (existing) existing.qty += 1;
            else cart.push({ productId: id, name: name, priceCents: priceCents, qty: 1 });
            renderCart();
          });
        });
        orderForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var msgEl = document.getElementById('orderMsg');
          if (!cart.length) {
            msgEl.style.color = '#fb7185';
            msgEl.textContent = 'Adicione pelo menos 1 produto ao carrinho antes de finalizar.';
            return;
          }
          var fd = new FormData(e.target);
          msgEl.style.color = '#94a3b8';
          msgEl.textContent = 'Registrando pedido e emitindo recibo...';
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/orders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                buyerName: fd.get('buyerName'),
                buyerEmail: fd.get('buyerEmail'),
                buyerPhone: fd.get('buyerPhone'),
                deliveryNotes: fd.get('deliveryNotes'),
                items: cart
              })
            });
            var data = await res.json();
            if (!res.ok) {
              msgEl.style.color = '#fb7185';
              msgEl.textContent = data.error || 'Não foi possível concluir o pedido.';
              return;
            }
            msgEl.style.color = '#34d399';
            msgEl.textContent = 'Pedido registrado! Código do Recibo: ' + data.order.receiptCode + ' · Total: ' + formatMoney(data.order.totalCents);
            cart = [];
            renderCart();
            e.target.reset();
            refreshOverview();
          } catch (err) {
            msgEl.style.color = '#fb7185';
            msgEl.textContent = 'Erro de conexão ao enviar pedido.';
          }
        });
      }

      // Dashboard tab & controls bindings
      var tabMainBtn = document.getElementById('tabMainBtn');
      var tabDashBtn = document.getElementById('tabDashBtn');
      var heroDashBtn = document.getElementById('heroOpenDashBtn');
      var dashGoMainBtn = document.getElementById('dashGoMainBtn');
      if (tabMainBtn) tabMainBtn.addEventListener('click', function() { switchView('main'); });
      if (tabDashBtn) tabDashBtn.addEventListener('click', function() { switchView('dashboard'); });
      if (heroDashBtn) heroDashBtn.addEventListener('click', function() { switchView('dashboard'); });
      if (dashGoMainBtn) dashGoMainBtn.addEventListener('click', function() { switchView('main'); });

      var dashSearchEl = document.getElementById('dashSearchInput');
      var dashFilterEl = document.getElementById('dashStatusFilter');
      if (dashSearchEl) dashSearchEl.addEventListener('input', renderDashboard);
      if (dashFilterEl) dashFilterEl.addEventListener('change', renderDashboard);

      var dashLoginForm = document.getElementById('dashLoginForm');
      if (dashLoginForm) {
        dashLoginForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('dashLoginMsg');
          if (msgEl) { msgEl.style.color = '#94a3b8'; msgEl.textContent = 'Autenticando...'; }
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/member-login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') })
            });
            var data = await res.json();
            if (!res.ok) {
              if (msgEl) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Credenciais inválidas.'; }
              return;
            }
            managerToken = data.token || '';
            managerName = (data.member && data.member.name) || 'Gestor';
            if (msgEl) { msgEl.style.color = '#34d399'; msgEl.textContent = 'Dashboard liberada!'; }
            refreshOverview();
          } catch (err) {
            if (msgEl) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
          }
        });
      }

      var dashQuickOpForm = document.getElementById('dashQuickOpForm');
      if (dashQuickOpForm) {
        dashQuickOpForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/management-records', {
              method: 'POST',
              headers: authHeaders(),
              body: JSON.stringify({
                category: fd.get('category'),
                title: fd.get('title'),
                reference: fd.get('reference'),
                amount: fd.get('amount'),
                status: 'Ativo'
              })
            });
            if (res.ok) {
              e.target.reset();
              refreshOverview();
            }
          } catch (err) {}
        });
      }

      var dashMetaForm = document.getElementById('dashMetaForm');
      if (dashMetaForm) {
        dashMetaForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('dashMetaMsg');
          if (msgEl) { msgEl.style.color = '#94a3b8'; msgEl.textContent = 'Salvando...'; }
          try {
            var res = await fetch('/api/sites/' + encodeURIComponent(slug) + '/site-meta', {
              method: 'PATCH',
              headers: authHeaders(),
              body: JSON.stringify({ title: fd.get('title'), subtitle: fd.get('subtitle') })
            });
            var data = await res.json();
            if (!res.ok) {
              if (msgEl) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Faça login como gerente/master.'; }
              return;
            }
            if (msgEl) { msgEl.style.color = '#34d399'; msgEl.textContent = 'Nome e descrição atualizados na página!'; }
            if (data.overview) applyOverview(data.overview);
            else refreshOverview();
          } catch (err) {
            if (msgEl) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
          }
        });
      }

      var dashCsvBtn = document.getElementById('dashExportCsvBtn');
      if (dashCsvBtn) {
        dashCsvBtn.addEventListener('click', function() {
          function csvCell(v) {
            return '"' + String(v || '').replace(/"/g, '""') + '"';
          }
          var lines = [['Tipo', 'Categoria', 'Titulo/Nome', 'Referencia/Contato', 'Valor', 'Status'].map(csvCell).join(',')];
          (latestOverview.records || []).forEach(function(r) {
            lines.push(['Operacao', r.category, r.title, r.reference, r.amount, r.status].map(csvCell).join(','));
          });
          (latestOverview.leads || []).forEach(function(l) {
            lines.push(['Cadastro', l.extraField || 'Pessoa', l.name, [l.email, l.phone].filter(Boolean).join(' '), '', 'Registrado'].map(csvCell).join(','));
          });
          var blob = new Blob([lines.join('\\n')], { type: 'text/csv;charset=utf-8;' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = slug + '-controle.csv';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        });
      }

      switchView(activeView);
      refreshOverview();
    })();
  </script>
</body>
</html>`;
}
