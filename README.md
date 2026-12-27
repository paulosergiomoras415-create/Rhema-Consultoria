# Rhema Consultoria — Catálogo de Prestadores de Serviços

Aplicação web em React, TypeScript, Vite e Tailwind CSS para consulta, gestão e compartilhamento de um catálogo de prestadores de serviços.

## Principais Recursos

- Busca e filtro por categoria com privacidade para clientes (`*******` em telefone e endereço).
- Seleção de profissionais e envio de solicitação pelo WhatsApp com campo para tipo de local (Residência, Empresa ou Outro) e descrição do serviço.
- Painel Administrativo (senha inicial padrão: `admin123` — altere após o primeiro acesso na aba **Marca, Logo & Senha**).
- Importação em lote por planilha Excel/CSV (`.xlsx`, `.xls`, `.csv`) com pré-visualização e download de modelo.
- Exportação de **CSV**, **PDF (A4)**, impressão otimizada e **Backup Completo (`.json`)**.
- Geração de **Link Atualizado** (`#c=...`) compactado com marca, WhatsApp, profissionais e logo.
- Integração com **Google Drive** (com login via conta Google, troca de e-mail para repasse a clientes, salvamento/atualização de backup JSON sem a senha administrativa e envio de planilha CSV).

## Executar Localmente

```bash
npm install
npm run dev
```

O servidor local será iniciado em `http://localhost:3000`.

## Validar e Gerar Build de Produção

```bash
npm run lint
npm run build
```

## Publicar no GitHub com Segurança

- Nunca coloque senhas, chaves privadas ou tokens de acesso pessoal (PAT) dentro do código do repositório.
- O arquivo `.gitignore` já bloqueia `.env*` (exceto `.env.example`), `*.key`, `*.pem`, `id_rsa*`, `node_modules/` e `dist/`.
- Pelo AI Studio, use o botão **GitHub** para conectar sua conta e enviar o código automaticamente sem precisar gerar chaves manuais.
- Se preferir enviar pelo terminal:

```bash
git init
git add .
git commit -m "Versão inicial do catálogo"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
git push -u origin main
```

## Configuração do Google Drive em Domínio Próprio

Se hospedar o aplicativo fora do AI Studio (por exemplo, Vercel, Netlify, GitHub Pages ou servidor próprio):

1. Acesse o Console do Firebase do projeto e adicione o novo domínio em **Authentication → Settings → Authorized domains**.
2. Certifique-se de que o escopo `https://www.googleapis.com/auth/drive.file` esteja habilitado na tela de consentimento OAuth do Google Cloud para que cada cliente possa conectar e trocar o próprio Gmail.

> **Importante:** os dados cadastrados localmente ficam salvos no `localStorage` do navegador. Para transferir tudo entre dispositivos ou clientes, use **Atualizar Link**, **Backup Completo (.json)** ou salve/carregue pela aba **Google Drive**.
