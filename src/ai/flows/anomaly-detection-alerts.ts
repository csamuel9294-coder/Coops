'use server';

/**
 * @fileOverview Implements anomaly detection and alerts for car wash stage timings.
 *
 * - `detectAnomalies` -  A function that detects anomalies in car wash stage timings and generates alerts.
 * - `AnomalyDetectionInput` - The input type for the `detectAnomalies` function.
 * - `AnomalyDetectionOutput` - The return type for the `detectAnomalies` function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnomalyDetectionInputSchema = z.object({
  stage: z.string().describe('The stage of the car wash process (e.g., wash bay, dry bay).'),
  averageTime: z.number().describe('The average time for the stage in seconds.'),
  currentTime: z.number().describe('The current time for the stage in seconds.'),
  branchId: z.string().describe('The ID of the car wash branch.'),
  vehicleRegistration: z.string().describe('The vehicle registration number.'),
  dateTime: z.string().describe('The date and time of the event.'),
});

export type AnomalyDetectionInput = z.infer<typeof AnomalyDetectionInputSchema>;

const AnomalyDetectionOutputSchema = z.object({
  isAnomaly: z.boolean().describe('Whether an anomaly is detected.'),
  alertMessage: z.string().describe('A message describing the anomaly, if any.'),
});

export type AnomalyDetectionOutput = z.infer<typeof AnomalyDetectionOutputSchema>;

export async function detectAnomalies(input: AnomalyDetectionInput): Promise<AnomalyDetectionOutput> {
  return anomalyDetectionFlow(input);
}

const anomalyDetectionPrompt = ai.definePrompt({
  name: 'anomalyDetectionPrompt',
  input: {schema: AnomalyDetectionInputSchema},
  output: {schema: AnomalyDetectionOutputSchema},
  prompt: `You are an AI assistant that detects anomalies in car wash stage timings.

  You receive the stage name, average time for the stage, and the current time for a vehicle in that stage.
  You also receive the branch ID, vehicle registration number and date time of the event.

  Determine if the current time is significantly different from the average time, indicating an anomaly.

  If the current time is more than 2 standard deviations from the average time, consider it an anomaly.

  Return whether an anomaly is detected and a message describing the anomaly if it exists.

  Stage: {{{stage}}}
  Average Time: {{{averageTime}}} seconds
  Current Time: {{{currentTime}}} seconds
  Branch ID: {{{branchId}}}
  Vehicle Registration: {{{vehicleRegistration}}}
  Date Time: {{{dateTime}}}

  Output in JSON format:
  {
    "isAnomaly": true/false,
    "alertMessage": "Explanation of the anomaly"
  }`,
});

const anomalyDetectionFlow = ai.defineFlow(
  {
    name: 'anomalyDetectionFlow',
    inputSchema: AnomalyDetectionInputSchema,
    outputSchema: AnomalyDetectionOutputSchema,
  },
  async input => {
    const {output} = await anomalyDetectionPrompt(input);
    return output!;
  }
);
