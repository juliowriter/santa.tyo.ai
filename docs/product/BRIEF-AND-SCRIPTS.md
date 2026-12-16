# Santa Video App — Brief and Scripts

> Historical brief (2026-12). v1 scope changed since: see [ABOUT.md](ABOUT.md), which wins wherever the two differ. The scripts below are still the source for the base clips (`content/script.json` holds the exact lines used).

Dec 12, 2026 · @Julio Rocha

## Product brief

Santa (or Papai Noel) says the child's name on a TV-ready video, in English, Portuguese, and Spanish with a free name preview and paid videos from $2.99.

**How it works:** a parent or grandparent picks a Santa, types the child's name, picks a few details, hears Santa say the name for free, pays, and gets the video plus a gift link.

### v1 scope

| In v1 (by Dec 17) | Later |
| --- | --- |
| 4 Santas (white, Black, Latino, Asian) × 3 languages (EN, PT, ES) = 12 base videos | - |
| Structured personalization: achievement, encouragement, pet, siblings, wish | Photo uploads |
| Free preview: Santa says the name (audio, about 5 s) | Live or call-style Santa |
| Stripe checkout, gift flow with scheduled delivery | Other characters (Easter Bunny, Tooth Fairy, birthdays) |
| Delivery page built for TV, plus MP4 download | Accounts, multi-year keepsakes |
| Premium free-text line, rewritten and moderated by AI |  |

### Pricing

| Tier | US | Brazil | Includes |
| --- | --- | --- | --- |
| Preview | Free | Grátis | Santa says the name (audio) |
| Single | $2.99 | R$ 19,90 | 1 child, structured personalization, HD download |
| Each additional kid | $1.99 | R$ 9,90 | 1 video naming up to 6 kids |

Gifts use the same prices.

### Unit cost target

Under $0.25 per order. Only the name, pet and sibling names, wish and premium line are generated per order; everything else is pre-rendered once (see Video architecture).

### Fields the order form collects

- Child's first name, plus optional phonetic spelling ("Thaís = Ta-EES")
- Boy, girl or neutral wording (needed for Portuguese: corajoso / corajosa)
- Santa choice, language, tier, modules
- Buyer email; for gifts, recipient email or WhatsApp and delivery date and time

### Metrics to watch daily

- Preview to paid conversion
- Gift share of orders
- Delivery page shares and tagged reaction videos
- Cost per paid order by channel (ads, influencer, groups)

### URLs 

- santa.tyo.ai (production)
- dev-santa.tyo.ai (development - this server)

## Video architecture

Each order is stitched from clips that already exist plus a few seconds of new voice and lip-sync, which keeps the cost per order low and delivery to minutes.

&#91;embedded content: video assembly · 4 sources, 1 assembler\]

Only text that passed moderation becomes new audio; base videos and module clips are reused across every order.

- **Cache name clips** by Santa, language and name: names like Sofia, Miguel and Olivia will repeat thousands of times.
- **Voice:** one fixed voice per Santa; use the phonetic spelling field when given; the free preview is the same audio, so what the parent approves is what gets lip-synced.
- **Lip-sync** runs only on close-up inserts that start and end on the neutral pose.
- **Queue:** render on payment, retry once, alert on failure; expect peak load Dec 23–24.

## English script

The base video runs about 60–75 s with two per-order name clips; slots in brackets are filled from the order. Setting: Santa in an armchair by the fire in his workshop, elves in soft focus behind him.

| # | Shot | Source | Santa says |
| --- | --- | --- | --- |
| 1 | Medium | Pre-rendered | "Ho ho ho! Well, hello there! Come a little closer… I've been hoping to talk to you." |
| 2 | Close-up | Per order (name clip A) | "\[NAME\]! Yes, you, \[NAME\]!" |
| 3 | Medium | Pre-rendered | "Every year my elves keep a very special book. Let me see… where is it… ah, here it is!" |
| 4 | Book close-up | Pre-rendered + text overlay | "Mmm-hmm… there you are." Name written in gold ink, then a gold check mark. |
| 5 | Close-up | Module clip: achievement | One line from the achievement list |
| 6 | Medium | Pre-rendered | "The elves and I were very proud. Being kind and brave is what the Nice List is all about." |
| 7 | Close-up | Module clip: encouragement (optional) | One line from the encouragement list |
| 8 | Close-up | Per order: wish, pet, siblings (optional) | Lines from the per-order modules |
| 9 | Medium | Pre-rendered | "Christmas Eve is almost here, and my sleigh is nearly ready. I'll be passing by your house!" |
| 10 | Close-up | Per order (name clip B) | "Merry Christmas, \[NAME\]!" |
| 11 | Wide, Santa waves | Pre-rendered | "Ho ho ho!" Then the end card (see Delivery page). |

**Filming rules for the base videos:**

- Every insert slot starts and ends on the same neutral pose, so clips cut in without a jump.
- Shots 1, 3, 6, 9 and 11 never show Santa's mouth in close-up; only inserts are lip-synced.
- If an optional module is skipped, shot 6 cuts straight to shot 9.
- Santa never promises a specific gift, so parents are never on the hook.

## Portuguese script (Papai Noel)

The shots and slots match the English script; the closing avoids "go to bed early" because many Brazilian families open presents at midnight on Christmas Eve.

| # | Fonte | Papai Noel diz |
| --- | --- | --- |
| 1 | Pré-gravado | "Ho ho ho! Olá! Chega mais pertinho… eu estava esperando para falar com você." |
| 2 | Por pedido (clipe de nome A) | "\[NOME\]! Isso mesmo, você, \[NOME\]!" |
| 3 | Pré-gravado | "Todo ano os meus duendes cuidam de um livro muito especial. Deixa eu ver… onde está… ah, achei!" |
| 4 | Pré-gravado + texto na tela | "Hum-hum… olha você aqui." Nome escrito em dourado, depois um check dourado. |
| 5 | Módulo: conquista | Uma frase da lista de conquistas |
| 6 | Pré-gravado | "Os duendes e eu ficamos muito orgulhosos. Ser gentil e ter coragem: é disso que a Lista das Crianças Boazinhas é feita." |
| 7 | Módulo: incentivo (opcional) | Uma frase da lista de incentivos |
| 8 | Por pedido: pedido, pet, irmãos (opcional) | Frases dos módulos por pedido |
| 9 | Pré-gravado | "O Natal está chegando e o meu trenó já está quase pronto. Eu vou passar aí na sua casa!" |
| 10 | Por pedido (clipe de nome B) | "Feliz Natal, \[NOME\]!" |
| 11 | Pré-gravado | "Ho ho ho!" Depois, a tela final. |

Shot 6 uses "ter coragem" instead of "corajoso/corajosa", so the base video needs no boy and girl versions. Only the module clips do.

## Personalization modules

Achievement and encouragement lines come from a fixed list, so each one is rendered once per Santa and language and reused in every order. Portuguese lines that change with gender have an (o/a) version; render both.

### Achievements (pick one)

| Key | English | Português |
| --- | --- | --- |
| brave\_doctor | "I heard you were very brave at the doctor this year." | "Fiquei sabendo que você foi muito corajoso(a) no médico este ano." |
| new\_school | "I heard you started at a new school this year, and you did great." | "Soube que você começou numa escola nova este ano e se saiu muito bem." |
| new\_baby | "I heard there's a new baby at home, and you've been a wonderful helper." | "Soube que chegou um bebê aí na sua casa, e que você tem ajudado muito." |
| moved\_home | "I heard you moved to a new home. Don't worry, I already have your new address!" | "Soube que você mudou de casa. Pode ficar tranquilo(a): eu já tenho o seu novo endereço!" |
| new\_country | "I heard you moved to a new country this year. I deliver all over the world, so I'll find you!" | "Soube que você veio morar num país novo este ano. Eu entrego presentes no mundo inteiro, então vou te achar!" |
| swim | "I saw you learned to swim this year. Splish splash!" | "Vi que você aprendeu a nadar este ano. Que orgulho!" |
| bike | "I hear you learned to ride a bike. Even my reindeer were impressed!" | "Soube que você aprendeu a andar de bicicleta. Até as minhas renas ficaram impressionadas!" |
| reading | "I heard you're reading all by yourself now." | "Soube que agora você já lê sozinho(a)." |
| helper | "I heard you've been a great helper at home." | "Soube que você tem ajudado muito em casa." |
| kind\_friend | "I heard you're kind to your friends and you share your toys." | "Soube que você é gentil com os amigos e divide os brinquedos." |

### Encouragement (optional, pick one)

| Key | English | Português |
| --- | --- | --- |
| listen\_family | "Keep listening to your family. That makes my elves smile." | "Continue ouvindo a sua família. Isso deixa os meus duendes felizes." |
| vegetables | "And keep eating your vegetables. The reindeer eat theirs too!" | "E continue comendo os legumes. As renas também comem os delas!" |
| bedtime | "Remember to go to bed on time. Growing kids need their rest." | "Lembre de dormir na hora certa. Quem está crescendo precisa descansar." |
| teeth | "Keep brushing your teeth every night, just like I do." | "Continue escovando os dentes toda noite, igualzinho a mim." |
| be\_kind\_sibling | "Be extra kind to your brothers and sisters this Christmas." | "Seja bem carinhoso(a) com os seus irmãos neste Natal." |

### Per-order modules (generated for each order)

| Module | English | Português | Tier |
| --- | --- | --- | --- |
| Wish | "I got your letter. You asked for \[WISH\], didn't you? I've written it down, and I'll talk to my elves." | "Recebi a sua cartinha. Você pediu \[PEDIDO\], não foi? Já anotei e vou conversar com os meus duendes." | Single and up |
| Pet | "And give \[PET\] a big hug from me. The reindeer say hi!" | "E dá um abraço no(a) \[PET\] por mim. As renas mandaram um oi!" | Single and up |
| Siblings | "And a very Merry Christmas to \[SIBLING\_1\] and \[SIBLING\_2\] too!" | "E um Feliz Natal bem grande pra \[IRMÃO\_1\] e \[IRMÃO\_2\] também!" | Family |
| Parent line | One AI-rewritten sentence (see Moderation) | Uma frase reescrita pela IA | Premium |

The wish line never promises delivery. \[WISH\] goes through the same name and moderation checks as free text, with a 40-character limit.

## Moderation

Every typed field (name, pet, siblings, wish, parent line) is checked before the preview is made, and nothing a parent types is ever spoken word for word except names.

### Name fields (name, pet, siblings)

1. Allow letters (accents included), spaces, hyphen and apostrophe; 1–30 characters.
2. Reject profanity and slur lists in EN, PT and ES, including spaced and leetspeak forms.
3. Run the LLM check below with `mode: name`. Block anything that is not plausibly a first name or pet name.
4. Free preview limit: 5 per email or device per day, so nobody farms clips for memes.

### Parent line and wish

- Parent line: 200 characters in, one rewritten sentence out (25 words max).
- Wish: 40 characters, toy or activity only.
- Output from the LLM goes through a second moderation API pass before voice generation.
- `review` results go to a human queue; the buyer sees "we're checking this line, you'll get your video within 2 hours."

### LLM prompt (copy-paste)

```
You check and write text for a personalized video in which Santa Claus speaks to a young child. Parents type the input. Your output is spoken by Santa to the child.

Input (JSON):
- mode: "name" | "wish" | "parent_line"
- language: "en" | "pt"
- gender_pt: "m" | "f" | "neutral" (Portuguese only)
- text: what the parent typed

Return only JSON:
{"status": "ok" | "blocked" | "review", "reason": "<short reason>", "output": "<text or empty>"}

mode "name": status ok only if text is plausibly a first name or a pet name in any language. output = the name exactly as typed. Block words, phrases, insults, brands, celebrities and characters.

mode "wish": status ok only if text is a toy, game, book, activity or experience a child would wish for. output = a short natural noun phrase in the target language ("uma bicicleta rosa", "a red bike"). Block weapons, adult items, pets as gifts, money, and anything not suitable for a young child.

mode "parent_line": rewrite the note as one warm, positive sentence of at most 25 words, in Santa's voice, in the target language, addressed to the child. Never copy the note word for word. If the note is fine but vague, write a general praise line based on it.

For every mode, status "blocked" if the text contains or implies:
- sexual or romantic content, or adult jokes
- violence, threats, fear or punishment ("Santa won't come", "coal", "naughty list")
- insults, shaming, or comments on body, weight or looks
- medical diagnoses or illness details ("brave at the doctor" is fine)
- religion or politics
- real people other than family first names; celebrities, brands, copyrighted characters
- addresses, phone numbers, school names or other details that locate the child
- secrets between Santa and the child, or asking the child to keep something from adults
- asking the child to do anything unsafe, or to contact anyone
- profanity or slurs in any language, including disguised spellings

status "review" (do not write output) if the note mentions death, grief, a missing or absent parent, divorce, illness in the family, or anything sad.

Santa never promises a specific gift. In Portuguese, use gender_pt for agreement; with "neutral", rephrase to avoid gendered adjectives.
```

## Delivery, sharing and launch

The brand appears only after Santa leaves, and the main way the product spreads is the child's reaction video, not the Santa video itself.

### Delivery page

- Big play button and full screen. No logo over the video.
- "Watch on TV" box: AirPlay and Chromecast steps in three lines, plus MP4 download.
- Gift orders: a sealed "open on Christmas Eve" card with the giver's note ("From Vovó Maria, with love"), sent by email or WhatsApp at the chosen time.
- Private link with an unguessable ID, not indexed by search engines; video auto-deleted Jan 31 unless the buyer saves it.

### End card and sharing loop

- End card (3 s, after the final "Ho ho ho!"): "Made with \[brand\] · Send Santa to a kid you love" + short URL.
- Under the video: "Film the reaction! Post it and tag @\[brand\] to get a free video for a sibling or cousin."
- "Send one to another kid" button prefills the gift flow; the buyer's next video is $1 off.
- Confirmation email and WhatsApp message carry the same reaction prompt.
