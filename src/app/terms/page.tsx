import { Legal } from "@/components/Legal";

export default function Terms() {
  return (
    <Legal
      doc={{
        en: { title: "Terms", body: [
          "You get a personalized video of Santa saying your child's name, for personal, non-commercial use.",
          "Santa is an AI-generated character. He never promises a specific gift.",
          "If something is wrong with your video, use “Something wrong with the video?” on the video page or write to santa@tyo.ai — we'll fix it or refund you.",
        ] },
        pt: { title: "Termos", body: [
          "Você recebe um vídeo personalizado do Papai Noel dizendo o nome da criança, para uso pessoal e não comercial.",
          "O Papai Noel é um personagem gerado por IA. Ele nunca promete um presente específico.",
          "Se algo estiver errado com o vídeo, use “Algum problema com o vídeo?” na página do vídeo ou escreva para santa@tyo.ai — corrigimos ou devolvemos o valor.",
        ] },
        es: { title: "Términos", body: [
          "Recibes un video personalizado de Santa diciendo el nombre de tu hijo, para uso personal y no comercial.",
          "Santa es un personaje generado por IA. Nunca promete un regalo específico.",
          "Si algo está mal con tu video, usa “¿Algún problema con el video?” en la página del video o escribe a santa@tyo.ai — lo arreglamos o te devolvemos el dinero.",
        ] },
      }}
    />
  );
}
