<script setup lang="ts">
import { SuiCommands, SuiCommand, CommandContext, commandText } from '../../commands/command';
/**
 * A row of buttons, one for each command it is given.  It knows nothing of what the commands do:
 * each button asks its command for its icon and label, whether it is enabled and whether it is lit,
 * and runs it on a click.  What the commands read is reactive, so the row is drawn again when the
 * selection changes.
 */
interface Props {
  domId: string,
  /** what the toolbar is, for screen readers */
  label: string,
  /** groups of command ids; a line is drawn between two groups */
  groups: string[][],
  context: CommandContext
}
const props = defineProps<Props>();
const groups: SuiCommand[][] = props.groups.map((ids) =>
  ids.map((id) => SuiCommands.find(id)).filter((command): command is SuiCommand => !!command));
const isEnabled = (command: SuiCommand) => command.enabled ? command.enabled(props.context) : true;
const isActive = (command: SuiCommand) => command.active ? command.active(props.context) : false;
const getId = (command: SuiCommand) => `${props.domId}-${command.id}`;
</script>
<template>
  <div class="ribbon-host" :id="domId">
    <div class="ribbon ribbon-tools" role="toolbar" :aria-label="label">
      <template v-for="(group, index) in groups" :key="index">
        <!-- A line before every group but the first.  Not `index > 0`: the build checks the template's types
             without knowing that `groups` is a list, takes the index for a string and reports an error. -->
        <span v-if="group !== groups[0]" class="ribbon-sep"></span>
        <!-- mousedown is stopped so that a click leaves the keyboard focus where it is, on the score -->
        <button v-for="command in group" :key="command.id" type="button" class="rbtn"
          :id="getId(command)"
          :class="{ 'is-on': isActive(command) }"
          :aria-pressed="isActive(command)"
          :disabled="!isEnabled(command)"
          :aria-label="commandText(command.label, context)"
          :title="commandText(command.label, context)"
          @mousedown.prevent
          @click.prevent="command.run(context)">
          <span :class="commandText(command.icon, context)"></span>
        </button>
      </template>
    </div>
  </div>
</template>
