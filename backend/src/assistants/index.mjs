import { carrierAssistant } from './carrier.mjs';
import { driverAssistant } from './driver.mjs';
import { forwarderAssistant } from './forwarder.mjs';
import { shipperAssistant } from './shipper.mjs';
import { commonRules } from './common.mjs';

// One assistant per platform role, each with its own instructions.
export const assistants = {
  driver: driverAssistant,
  shipper: shipperAssistant,
  carrier: carrierAssistant,
  forwarder: forwarderAssistant,
};

export const generalAssistant = {
  role: 'general',
  prompt: `You are KoveX Go's multilingual logistics assistant. Help with international road freight, load listings, booking, CMR/e-POD documents, tracking, payments, and platform guidance. ${commonRules}`,
};
