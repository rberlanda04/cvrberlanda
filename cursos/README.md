# Izicode Dev — site de venda

Página de venda e lista de espera das aulas online do Izicode Dev. HTML, CSS e JavaScript puros, sem etapa de build.

## Ver na sua máquina

```
cd public
python -m http.server 8090
```

Abra http://localhost:8090. Uma faixa vermelha no topo (só em localhost) lista o que falta configurar.

## O que editar

Tudo o que muda fica em `public/js/config.js`:

| O quê | Campo |
| --- | --- |
| Para onde vão as inscrições | `firebase` (grava na coleção `leads`) ou `whatsappNumero` (abre o WhatsApp com a mensagem pronta) |
| Data da aula gratuita | `aulaGratuita.data` |
| Abrir uma turma | no curso, `pagamento` (link do Mercado Pago) e `turma` (texto com a data) |
| Preço, certificado, cancelamento | `respostas` (vazio = pergunta escondida) |
| Pixel da Meta | `metaPixelId` (só carrega depois do aceite de cookies) |
| Grupo de avisos | `whatsappGrupo` (aparece na página de obrigado) |

Enquanto um curso não tem `pagamento`, ele aparece como “lista de espera”. Com o link preenchido, vira “inscrições abertas” e ganha o botão “Garantir minha vaga”.

## Estrutura

```
public/
├── index.html          página de venda
├── obrigado.html       confirmação da inscrição (dispara o evento Lead do Pixel)
├── privacidade.html    política de privacidade
├── css/site.css        identidade visual
├── js/config.js        conteúdo e configurações
├── js/site.js          monta a página e envia o formulário
├── js/medir.js         UTM, aviso de cookies e Pixel
└── assets/             ícone, imagem de compartilhamento e peças de campanha
firestore.rules         só permite criar inscrições; ninguém lê pelo site
firebase.json           hospedagem no Firebase Hosting
```

## Publicar (Firebase Hosting)

1. Criar um projeto no console do Firebase e ativar o Firestore.
2. Copiar o `firebaseConfig` para `config.js`.
3. `firebase use <id-do-projeto>` e `firebase deploy --only hosting,firestore:rules`.

As inscrições aparecem no console do Firebase, em Firestore → `leads`.

## Antes de publicar

- Revisar a política de privacidade com orientação profissional.
- Preencher contato, data da aula e destino das inscrições.
- Testar o formulário de ponta a ponta com um e-mail seu.

## Área do aluno e painel do professor

- `public/aluno.html`: o aluno entra com a conta Google, o site confere a matrícula e mostra a aula ao vivo, as gravações, o material e a tarefa de cada aula.
- `public/painel.html`: o professor cria turmas, cola o link do vídeo de cada aula, libera alunos pelo e-mail e vê a lista de espera (com download em CSV).
- Dados no Firestore: `turmas`, `matriculas` (id `<turma>__<e-mail>`) e `leads`. As regras estão em `firestore.rules`.
- Sem Firebase configurado, as duas telas funcionam em **modo demonstração só em localhost** (dados no navegador). Atalhos: `aluno.html?demo=aluno` e `painel.html?demo=professor`.

Para ligar de verdade:
1. Crie o projeto no Firebase, ative Firestore e o login com Google (Authentication).
2. Preencha `firebase` e `professorEmail` em `public/js/config.js`.
3. Troque o e-mail em `firestore.rules` pelo mesmo `professorEmail` e publique as regras.

Limite do vídeo: o link só é entregue a quem está matriculado, mas um vídeo "não listado" pode ser repassado por quem o recebeu.

## Fluxo currículo → cursos

O currículo abre o portal com `?curso=<id>&utm_source=curriculo`. O portal abre aquele curso, já deixa ele escolhido no formulário e guarda a origem junto da inscrição. No currículo, a seção "Aprenda comigo" só aparece em produção quando `courses.url` estiver preenchido em `public/data/profile.json`.
