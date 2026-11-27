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

export function renderGeneratedSiteHtml(site: StoredSite): string {
  const safeSlug = escapeHtml(site.slug);
  const safeSubdomain = escapeHtml(site.subdomain || 'app');
  const safeTitle = escapeHtml(site.title);
  const safeSub = escapeHtml(site.subtitle);
  const safeBadge = escapeHtml(site.badgeLabel);
  const safeCta = escapeHtml(site.heroCta);
  const safeFooter = escapeHtml(site.footerText);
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
      <section id="loja" style="margin-top:36px;">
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
      </section>
      <script>
        (function() {
          var cart = [];
          function formatMoney(cents) {
            return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
          }
          function renderCart() {
            var box = document.getElementById('cartItems');
            var totalEl = document.getElementById('cartTotal');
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
          document.getElementById('orderForm').addEventListener('submit', async function(e) {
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
              var res = await fetch('/api/sites/${safeSlug}/orders', {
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
            } catch (err) {
              msgEl.style.color = '#fb7185';
              msgEl.textContent = 'Erro de conexão ao enviar pedido.';
            }
          });
        })();
      </script>`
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
          <button type="button" onclick="window.print()" style="padding:10px 18px;border:none;border-radius:8px;background:#0f172a;color:#ffffff;font-weight:700;font-size:13px;cursor:pointer;">Imprimir / Salvar PDF</button>
        </div>
      </section>`
    : '';

  // Auth Portal Section (for auth_portal, web_app, or management_panel)
  const authPortalHtml =
    site.templateType === 'auth_portal' ||
    site.templateType === 'web_app' ||
    site.templateType === 'management_panel'
      ? `
      <section id="portal-acesso" style="margin-top:32px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px;">
        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:22px;">
          <h3 style="margin:0 0 6px 0;font-size:18px;color:#ffffff;">Login de Acesso</h3>
          <p style="margin:0 0 14px 0;font-size:12px;color:#94a3b8;">Entre com sua conta cadastrada neste sistema (${safeSubdomain}.blubeck.app).</p>
          <form id="memberLoginForm" style="display:grid;gap:10px;">
            <input name="email" type="email" required placeholder="Seu e-mail" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="password" type="password" required placeholder="Sua senha" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <button type="submit" style="padding:11px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:14px;cursor:pointer;">Entrar no Painel</button>
            <p id="memberLoginMsg" style="margin:0;font-size:12px;color:#34d399;"></p>
          </form>
        </div>

        <div style="background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:22px;">
          <h3 style="margin:0 0 6px 0;font-size:18px;color:#ffffff;">Novo Cadastro de Acesso</h3>
          <p style="margin:0 0 14px 0;font-size:12px;color:#94a3b8;">Crie um login de operador, paciente, cliente ou gestor para usar este painel.</p>
          <form id="memberRegForm" style="display:grid;gap:10px;">
            <input name="name" required placeholder="Nome completo" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="email" type="email" required placeholder="Seu e-mail" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <input name="password" type="password" required minlength="6" placeholder="Crie uma senha (mín. 6)" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
            <button type="submit" style="padding:11px;border-radius:8px;border:none;background:#2563eb;color:#ffffff;font-weight:700;font-size:14px;cursor:pointer;">Cadastrar Login</button>
            <p id="memberRegMsg" style="margin:0;font-size:12px;color:#34d399;"></p>
          </form>
        </div>
      </section>
      <script>
        (function() {
          document.getElementById('memberRegForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            var fd = new FormData(e.target);
            var msgEl = document.getElementById('memberRegMsg');
            msgEl.style.color = '#94a3b8';
            msgEl.textContent = 'Criando conta...';
            try {
              var res = await fetch('/api/sites/${safeSlug}/member-register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password') })
              });
              var data = await res.json();
              if (!res.ok) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Erro ao cadastrar.'; return; }
              msgEl.style.color = '#34d399';
              msgEl.textContent = 'Login cadastrado! Agora você já pode entrar ao lado.';
              e.target.reset();
            } catch (err) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
          });
          document.getElementById('memberLoginForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            var fd = new FormData(e.target);
            var msgEl = document.getElementById('memberLoginMsg');
            msgEl.style.color = '#94a3b8';
            msgEl.textContent = 'Autenticando...';
            try {
              var res = await fetch('/api/sites/${safeSlug}/member-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') })
              });
              var data = await res.json();
              if (!res.ok) { msgEl.style.color = '#fb7185'; msgEl.textContent = data.error || 'Credenciais inválidas.'; return; }
              msgEl.style.color = '#34d399';
              msgEl.textContent = 'Bem-vindo(a), ' + data.member.name + '! Acesso liberado ao painel.';
              var mgmtSection = document.getElementById('painel-gerenciamento');
              if (mgmtSection) mgmtSection.style.borderColor = '${safeAccent}';
            } catch (err) { msgEl.style.color = '#fb7185'; msgEl.textContent = 'Erro de conexão.'; }
          });
        })();
      </script>`
      : '';

  // Management Operational Console (for management_panel)
  const managementPanelHtml =
    site.templateType === 'management_panel'
      ? `
      <section id="painel-gerenciamento" style="margin-top:32px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:24px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px 0;font-size:20px;color:#ffffff;">Painel de Gerenciamento Operacional</h2>
            <p style="margin:0;font-size:12px;color:#94a3b8;">Registre atendimentos, estoque, vendas de caixa, clientes ou financeiro neste subdomínio.</p>
          </div>
          <span style="font-size:11px;font-family:monospace;padding:4px 10px;border-radius:6px;background:#07090e;border:1px solid #1e293b;color:${safeAccent};">Banco Ativo · ${safeSubdomain}</span>
        </div>

        <form id="mgmtRecordForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:18px;">
          <select name="category" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;">
            <option value="Atendimento / Agenda">Atendimento / Agenda</option>
            <option value="Estoque / Produto">Estoque / Produto</option>
            <option value="Caixa / Venda">Caixa / Venda</option>
            <option value="Cliente / Paciente">Cliente / Paciente</option>
            <option value="Financeiro / Conta">Financeiro / Conta</option>
          </select>
          <input name="title" required placeholder="Descrição / Nome do item ou cliente" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
          <input name="reference" placeholder="Código / Sala / Lote / Obs." style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
          <input name="amount" placeholder="Qtd / Valor (ex: R$ 150,00)" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:13px;" />
          <button type="submit" style="padding:10px 16px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:13px;cursor:pointer;">Lançar no Painel</button>
        </form>
        <p id="mgmtMsg" style="margin:0 0 12px 0;font-size:12px;color:#34d399;"></p>
        <div id="mgmtList" style="display:grid;gap:8px;font-size:13px;color:#cbd5e1;">Carregando registros do painel...</div>
      </section>
      <script>
        (function() {
          async function refreshMgmt() {
            var box = document.getElementById('mgmtList');
            if (!box) return;
            try {
              var res = await fetch('/api/sites/${safeSlug}/management-records');
              var data = await res.json();
              var records = Array.isArray(data.records) ? data.records : [];
              box.innerHTML = '';
              if (!records.length) {
                var empty = document.createElement('div');
                empty.style.color = '#64748b';
                empty.textContent = 'Nenhum lançamento operacional ainda. Use o formulário acima para registrar o primeiro item.';
                box.appendChild(empty);
                return;
              }
              records.forEach(function(rec) {
                var card = document.createElement('div');
                card.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;background:#07090e;border:1px solid #1e293b;';
                var left = document.createElement('div');
                var cat = document.createElement('span');
                cat.style.cssText = 'font-size:10px;font-family:monospace;color:${safeAccent};margin-right:8px;';
                cat.textContent = '[' + (rec.category || 'Geral') + ']';
                var ttl = document.createElement('strong');
                ttl.style.color = '#ffffff';
                ttl.textContent = rec.title || '';
                left.appendChild(cat);
                left.appendChild(ttl);
                if (rec.reference) {
                  var ref = document.createElement('div');
                  ref.style.cssText = 'font-size:11px;color:#94a3b8;margin-top:2px;';
                  ref.textContent = rec.reference;
                  left.appendChild(ref);
                }
                var right = document.createElement('div');
                right.style.cssText = 'font-family:monospace;font-size:12px;color:#34d399;';
                right.textContent = rec.amount || rec.status || 'Registrado';
                card.appendChild(left);
                card.appendChild(right);
                box.appendChild(card);
              });
            } catch (err) {
              box.textContent = 'Erro ao carregar registros.';
            }
          }
          refreshMgmt();
          document.getElementById('mgmtRecordForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            var fd = new FormData(e.target);
            var msg = document.getElementById('mgmtMsg');
            msg.style.color = '#94a3b8';
            msg.textContent = 'Salvando lançamento...';
            try {
              var res = await fetch('/api/sites/${safeSlug}/management-records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  category: fd.get('category'),
                  title: fd.get('title'),
                  reference: fd.get('reference'),
                  amount: fd.get('amount')
                })
              });
              var data = await res.json();
              if (!res.ok) { msg.style.color = '#fb7185'; msg.textContent = data.error || 'Erro ao salvar.'; return; }
              msg.style.color = '#34d399';
              msg.textContent = 'Lançamento salvo no painel!';
              e.target.reset();
              refreshMgmt();
            } catch (err) {
              msg.style.color = '#fb7185';
              msg.textContent = 'Erro de conexão.';
            }
          });
        })();
      </script>`
      : '';

  // Tailored Lead / Registration Form
  let formTitle = 'Cadastro do Cliente';
  let formSubtitle = 'Preencha seus dados abaixo para registrar sua solicitação.';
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
    formTitle = 'Pré-Cadastro de Cliente / Fornecedor / Paciente';
    formSubtitle = 'Cadastre novos contatos vinculados diretamente a este painel de gerenciamento.';
    extraLabel = 'Setor / Unidade / CPF ou CNPJ';
  }

  const formHtml = site.includeSignupForm
    ? `
      <section id="cadastro" style="margin-top:36px;background:#0e131d;border:1px solid #1e293b;border-radius:14px;padding:24px;">
        <h2 style="margin:0 0 6px 0;font-size:20px;color:#ffffff;">${escapeHtml(formTitle)}</h2>
        <p style="margin:0 0 18px 0;font-size:13px;color:#94a3b8;">${escapeHtml(formSubtitle)}</p>
        <form id="leadForm" style="display:grid;gap:12px;">
          <input name="name" required placeholder="Nome completo" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="email" type="email" required placeholder="Seu melhor e-mail" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="phone" placeholder="WhatsApp / Telefone" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <input name="extraField" placeholder="${escapeHtml(extraLabel)}" style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;" />
          <textarea name="notes" rows="3" placeholder="Detalhes adicionais..." style="padding:10px 12px;border-radius:8px;border:1px solid #1e293b;background:#07090e;color:#f1f5f9;font-size:14px;"></textarea>
          <button type="submit" style="padding:12px 18px;border-radius:8px;border:none;background:${safeAccent};color:#07090e;font-weight:700;font-size:14px;cursor:pointer;">${safeCta}</button>
          <p id="leadMsg" style="margin:4px 0 0 0;font-size:13px;color:#34d399;"></p>
        </form>
      </section>
      <script>
        document.getElementById('leadForm').addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var msgEl = document.getElementById('leadMsg');
          msgEl.style.color = '#94a3b8';
          msgEl.textContent = 'Enviando registro...';
          try {
            var res = await fetch('/api/sites/${safeSlug}/leads', {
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
            msgEl.textContent = 'Registro enviado com sucesso!';
            e.target.reset();
          } catch (err) {
            msgEl.style.color = '#fb7185';
            msgEl.textContent = 'Erro de conexão.';
          }
        });
      </script>`
    : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#07090e;color:#f1f5f9;">
  <div style="max-width:960px;margin:0 auto;padding:42px 20px;">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
      <span style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${safeAccent};">${safeBadge}</span>
      <span style="font-size:11px;font-family:monospace;color:#64748b;">${safeSubdomain}.blubeck.app</span>
    </div>
    <h1 style="margin:0 0 12px 0;font-size:34px;line-height:1.15;color:#ffffff;">${safeTitle}</h1>
    <p style="margin:0 0 24px 0;font-size:16px;line-height:1.6;color:#94a3b8;max-width:720px;">${safeSub}</p>
    ${site.includeSignupForm ? `<a href="#cadastro" style="display:inline-block;padding:12px 22px;border-radius:8px;background:${safeAccent};color:#07090e;font-weight:700;font-size:14px;text-decoration:none;">${safeCta}</a>` : ''}
    <div style="margin-top:34px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;">
      ${sectionsHtml}
    </div>
    ${storeHtml}
    ${documentHtml}
    ${authPortalHtml}
    ${managementPanelHtml}
    ${formHtml}
    <footer style="margin-top:44px;padding-top:20px;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
      ${safeFooter}
    </footer>
  </div>
</body>
</html>`;
}
