import { Legal } from "@/components/Legal";

export default function Privacy() {
  return (
    <Legal
      doc={{
        en: { title: "Privacy", body: [
          "We collect only what we need to make your video: the child's first name (and how to say it), the Santa and message you pick, and your email.",
          "We never ask for a last name, address, school or photo. Names are checked automatically so Santa never says anything inappropriate.",
          "Video links are private and not indexed by search engines. Videos are deleted on January 31; download the MP4 to keep it.",
          "Payments are handled by Stripe; we never see your card. Write to santa@tyo.ai to delete your data at any time.",
        ] },
        pt: { title: "Privacidade", body: [
          "Coletamos só o necessário para fazer o vídeo: o primeiro nome da criança (e como se fala), o Papai Noel e a mensagem escolhidos, e o seu e-mail.",
          "Nunca pedimos sobrenome, endereço, escola ou foto. Os nomes são verificados automaticamente para o Papai Noel nunca dizer nada impróprio.",
          "Os links dos vídeos são privados e não aparecem em buscadores. Os vídeos são apagados em 31 de janeiro; baixe o MP4 para guardar.",
          "Os pagamentos são processados pela Stripe; nunca vemos o seu cartão. Escreva para santa@tyo.ai para apagar seus dados a qualquer momento.",
        ] },
        es: { title: "Privacidad", body: [
          "Solo recopilamos lo necesario para hacer tu video: el primer nombre del niño (y cómo se pronuncia), el Santa y el mensaje que eliges, y tu correo.",
          "Nunca pedimos apellido, dirección, escuela ni foto. Los nombres se revisan automáticamente para que Santa nunca diga nada inapropiado.",
          "Los enlaces de los videos son privados y no aparecen en buscadores. Los videos se borran el 31 de enero; descarga el MP4 para guardarlo.",
          "Los pagos los procesa Stripe; nunca vemos tu tarjeta. Escribe a santa@tyo.ai para borrar tus datos en cualquier momento.",
        ] },
      }}
    />
  );
}
