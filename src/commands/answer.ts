import {
  type ChatInputCommandInteraction,
  SlashCommandBuilder,
} from "discord.js";
import { pollStore } from "../store/pollStore";
import { buildRevealEmbed } from "../utils/embeds";
import { recordConcoursScores } from "../utils/reveal";
import { parseAnswerLetters } from "../utils/scoring";

export const answerCommand = {
  data: new SlashCommandBuilder()
    .setName("answer")
    .setDescription("Ajoute ou remplace la correction du QCM actif")
    .addStringOption((o) =>
      o
        .setName("answers")
        .setDescription("Bonnes réponses, ex: A, AC, BCD")
        .setRequired(true)
        .setMinLength(1)
        .setMaxLength(9),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const poll = pollStore.get(interaction.channelId);

    if (!poll) {
      await interaction.reply({
        content:
          "❌ Aucun QCM trouvé dans ce salon. Poste une question avec `/concours next` ou `/qcm` d'abord.",
        flags: ["Ephemeral"],
      });
      return;
    }

    const answers = parseAnswerLetters(
      interaction.options.getString("answers", true),
    );

    if (answers.length === 0) {
      await interaction.reply({
        content:
          "❌ Donne au moins une réponse entre A et D. Exemple: `/answer answers:AC`.",
        flags: ["Ephemeral"],
      });
      return;
    }

    poll.correctAnswers = answers;
    pollStore.set(interaction.channelId, poll);

    if (poll.revealed) {
      await interaction.deferReply({ flags: ["Ephemeral"] });

      const channel = await interaction.client.channels
        .fetch(interaction.channelId)
        .catch(() => null);
      if (!channel?.isTextBased() || !("messages" in channel)) {
        await interaction.editReply(
          "❌ Correction enregistrée, mais impossible de retrouver le salon pour éditer le résultat.",
        );
        return;
      }

      const message = await channel.messages
        .fetch(poll.messageId)
        .catch((): null => null);
      if (!message) {
        await interaction.editReply(
          "❌ Correction enregistrée, mais impossible de retrouver le message du QCM.",
        );
        return;
      }

      const userNames = new Map<string, string>();
      for (const userId of poll.votes.keys()) {
        const member =
          "guild" in channel
            ? await channel.guild.members.fetch(userId).catch((): null => null)
            : null;
        userNames.set(userId, member?.displayName ?? `<@${userId}>`);
      }

      await message.edit({
        embeds: [buildRevealEmbed(poll, userNames)],
        components: [],
      });
      await recordConcoursScores(poll);

      await interaction.editReply(
        `✅ Correction ajoutée au résultat : **${answers.join(" + ")}**.`,
      );
      return;
    }

    await interaction.reply({
      content: `✅ Correction enregistrée pour **${poll.question}** : **${answers.join(" + ")}**. Elle sera utilisée en priorité au prochain \`/reveal\`.`,
      flags: ["Ephemeral"],
    });
  },
};
