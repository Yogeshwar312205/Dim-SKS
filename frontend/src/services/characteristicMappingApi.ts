/**
 * Phase 3C: Characteristic Mapping API
 * API client for characteristic mapping endpoints
 */

import api from './api';
import {
  CharacteristicSourceInput,
  ListCharacteristicSourcesResponse,
  CreateCharacteristicSourceResponse,
  GetCharacteristicSourceResponse,
  CharacteristicInput,
  CharacteristicUpdateInput,
  ListCharacteristicsResponse,
  CreateCharacteristicResponse,
  GetCharacteristicResponse,
  UpdateCharacteristicResponse,
  CharacteristicMappingInput,
  ListCharacteristicMappingsResponse,
  CreateCharacteristicMappingResponse,
  GetCharacteristicMappingResponse,
  UpdateCharacteristicMappingResponse,
  MappingReviewInput,
  CreateMappingReviewResponse,
  ListMappingReviewsResponse
} from '../types/characteristicMapping';

// ============================================================================
// Characteristic Source API
// ============================================================================

export async function listCharacteristicSources(
  workspaceId: string
): Promise<ListCharacteristicSourcesResponse> {
  const response = await api.get(`/sks/workspaces/${workspaceId}/sources`);
  return response.data;
}

export async function createCharacteristicSource(
  workspaceId: string,
  data: CharacteristicSourceInput
): Promise<CreateCharacteristicSourceResponse> {
  const response = await api.post(`/sks/workspaces/${workspaceId}/sources`, data);
  return response.data;
}

export async function getCharacteristicSource(
  workspaceId: string,
  sourceId: string
): Promise<GetCharacteristicSourceResponse> {
  const response = await api.get(`/sks/workspaces/${workspaceId}/sources/${sourceId}`);
  return response.data;
}

export async function deleteCharacteristicSource(
  workspaceId: string,
  sourceId: string
): Promise<{ message: string }> {
  const response = await api.delete(`/sks/workspaces/${workspaceId}/sources/${sourceId}`);
  return response.data;
}

// ============================================================================
// Characteristic API
// ============================================================================

export async function listCharacteristics(
  workspaceId: string,
  sourceType?: string
): Promise<ListCharacteristicsResponse> {
  const params = sourceType ? { sourceType } : {};
  const response = await api.get(`/sks/workspaces/${workspaceId}/characteristics`, {
    params
  });
  return response.data;
}

export async function createCharacteristic(
  workspaceId: string,
  data: CharacteristicInput
): Promise<CreateCharacteristicResponse> {
  const response = await api.post(`/sks/workspaces/${workspaceId}/characteristics`, data);
  return response.data;
}

export async function getCharacteristic(
  workspaceId: string,
  characteristicId: string
): Promise<GetCharacteristicResponse> {
  const response = await api.get(
    `/sks/workspaces/${workspaceId}/characteristics/${characteristicId}`
  );
  return response.data;
}

export async function updateCharacteristic(
  workspaceId: string,
  characteristicId: string,
  data: CharacteristicUpdateInput
): Promise<UpdateCharacteristicResponse> {
  const response = await api.put(
    `/sks/workspaces/${workspaceId}/characteristics/${characteristicId}`,
    data
  );
  return response.data;
}

export async function deleteCharacteristic(
  workspaceId: string,
  characteristicId: string
): Promise<{ message: string }> {
  const response = await api.delete(
    `/sks/workspaces/${workspaceId}/characteristics/${characteristicId}`
  );
  return response.data;
}

// ============================================================================
// Characteristic Mapping API
// ============================================================================

export async function listCharacteristicMappings(
  workspaceId: string,
  filters?: { status?: string; mappingType?: string }
): Promise<ListCharacteristicMappingsResponse> {
  const response = await api.get(`/sks/workspaces/${workspaceId}/mappings`, {
    params: filters
  });
  return response.data;
}

export async function createCharacteristicMapping(
  workspaceId: string,
  data: CharacteristicMappingInput
): Promise<CreateCharacteristicMappingResponse> {
  const response = await api.post(`/sks/workspaces/${workspaceId}/mappings`, data);
  return response.data;
}

export async function getCharacteristicMapping(
  workspaceId: string,
  mappingId: string
): Promise<GetCharacteristicMappingResponse> {
  const response = await api.get(`/sks/workspaces/${workspaceId}/mappings/${mappingId}`);
  return response.data;
}

export async function updateCharacteristicMapping(
  workspaceId: string,
  mappingId: string,
  data: { explanation: string }
): Promise<UpdateCharacteristicMappingResponse> {
  const response = await api.put(
    `/sks/workspaces/${workspaceId}/mappings/${mappingId}`,
    data
  );
  return response.data;
}

export async function deleteCharacteristicMapping(
  workspaceId: string,
  mappingId: string
): Promise<{ message: string }> {
  const response = await api.delete(`/sks/workspaces/${workspaceId}/mappings/${mappingId}`);
  return response.data;
}

// ============================================================================
// Mapping Review API
// ============================================================================

export async function createMappingReview(
  workspaceId: string,
  mappingId: string,
  data: MappingReviewInput
): Promise<CreateMappingReviewResponse> {
  const response = await api.post(
    `/sks/workspaces/${workspaceId}/mappings/${mappingId}/reviews`,
    data
  );
  return response.data;
}

export async function listMappingReviews(
  workspaceId: string,
  mappingId: string
): Promise<ListMappingReviewsResponse> {
  const response = await api.get(
    `/sks/workspaces/${workspaceId}/mappings/${mappingId}/reviews`
  );
  return response.data;
}
