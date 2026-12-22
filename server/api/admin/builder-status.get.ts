import { defineEventHandler } from "h3";
import { isAdminBuilderEnabled } from "../../utils/adminBuilder";

export interface AdminBuilderStatusResponse {
  enabled: boolean;
}

export default defineEventHandler((event): AdminBuilderStatusResponse => {
  return {
    enabled: isAdminBuilderEnabled(event),
  };
});
