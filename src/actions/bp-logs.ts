"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { verifyActionSession } from "@/lib/auth/server";
import { removeBpImageSafely, uploadBpImage } from "@/lib/bp/storage";
import { bpFormSchema, isBpValidationErrorKey } from "@/lib/validations/bp";

export type BpFormState =
  | { error?: string; success?: boolean }
  | undefined;

type ErrorsTranslator = Awaited<ReturnType<typeof getTranslations<"errors">>>;

type ParsedBpPayload =
  | {
      data: {
        systolic: number;
        diastolic: number;
        pulse: number | null;
        measured_at?: string;
        imageFile?: File;
        removeImage: boolean;
      };
    }
  | { error: string };

type DbErrorLike = {
  code?: string;
  message: string;
};

function logBpDbError(action: string, error: DbErrorLike): void {
  console.error(`[bp] ${action} failed`, {
    code: error.code,
    message: error.message,
  });
}

async function getAuthContext(t: ErrorsTranslator) {
  const session = await verifyActionSession("authenticated");
  if (!session.ok) {
    return {
      error:
        session.reason === "unavailable"
          ? t("bp.sessionUnavailable")
          : t("bp.mustBeSignedIn"),
    } as const;
  }
  return { supabase: session.supabase, userId: session.userId } as const;
}

function parseBpFormData(
  t: ErrorsTranslator,
  formData: FormData,
  fallback: "unableToCreate" | "unableToUpdate",
): ParsedBpPayload {
  const parsed = bpFormSchema.safeParse({
    systolic: formData.get("systolic"),
    diastolic: formData.get("diastolic"),
    pulse: formData.get("pulse"),
    measuredAt: formData.get("measuredAt"),
    image: formData.get("image"),
    removeImage: formData.get("removeImage"),
  });
  if (!parsed.success) {
    const issueMessage = parsed.error.issues[0].message;
    return {
      error: isBpValidationErrorKey(issueMessage)
        ? t(`validation.bp.${issueMessage}`)
        : t(`bp.${fallback}`),
    };
  }

  const { systolic, diastolic, pulse, measuredAt, image, removeImage } =
    parsed.data;

  return {
    data: {
      systolic,
      diastolic,
      pulse: pulse ?? null,
      ...(measuredAt ? { measured_at: new Date(measuredAt).toISOString() } : {}),
      imageFile: image,
      removeImage: Boolean(removeImage),
    },
  };
}

export async function createBpLog(
  _prev: BpFormState,
  formData: FormData,
): Promise<BpFormState> {
  const t = await getTranslations("errors");
  const auth = await getAuthContext(t);
  if ("error" in auth) return { error: auth.error };

  const parsed = parseBpFormData(t, formData, "unableToCreate");
  if ("error" in parsed) return { error: parsed.error };

  const { imageFile, removeImage: _removeImage, ...dbFields } = parsed.data;
  void _removeImage;

  let uploadedPath: string | null = null;
  if (imageFile) {
    const uploadResult = await uploadBpImage(
      auth.supabase,
      auth.userId,
      imageFile,
    );
    if ("error" in uploadResult) {
      return { error: t(`image.${uploadResult.error}`) };
    }
    uploadedPath = uploadResult.path;
  }

  const { error } = await auth.supabase.from("blood_pressure_logs").insert({
    user_id: auth.userId,
    ...dbFields,
    image: uploadedPath,
  });

  if (error) {
    if (uploadedPath) {
      await removeBpImageSafely(auth.supabase, uploadedPath);
    }
    logBpDbError("createBpLog", error);
    return { error: t("bp.unableToCreate") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/trends");
  return { success: true };
}

export async function updateBpLog(
  _prev: BpFormState,
  formData: FormData,
): Promise<BpFormState> {
  const t = await getTranslations("errors");
  const auth = await getAuthContext(t);
  if ("error" in auth) return { error: auth.error };

  const idResult = z.uuid().safeParse(formData.get("id"));
  if (!idResult.success) return { error: t("bp.invalidRecordId") };

  const parsed = parseBpFormData(t, formData, "unableToUpdate");
  if ("error" in parsed) return { error: parsed.error };

  const { data: existing, error: fetchError } = await auth.supabase
    .from("blood_pressure_logs")
    .select("id, image")
    .eq("id", idResult.data)
    .eq("user_id", auth.userId)
    .maybeSingle();

  if (fetchError) {
    logBpDbError("updateBpLog fetch", fetchError);
    return { error: t("bp.unableToUpdate") };
  }
  if (!existing) return { error: t("bp.recordNotFound") };

  const existingImage = (existing as { id: string; image: string | null }).image;
  const { imageFile, removeImage, ...dbFields } = parsed.data;

  let uploadedPath: string | null = null;
  let nextImage: string | null = existingImage;

  if (imageFile) {
    const uploadResult = await uploadBpImage(
      auth.supabase,
      auth.userId,
      imageFile,
    );
    if ("error" in uploadResult) {
      return { error: t(`image.${uploadResult.error}`) };
    }
    uploadedPath = uploadResult.path;
    nextImage = uploadResult.path;
  } else if (removeImage) {
    nextImage = null;
  }

  const { data, error } = await auth.supabase
    .from("blood_pressure_logs")
    .update({
      ...dbFields,
      image: nextImage,
    })
    .eq("id", idResult.data)
    .eq("user_id", auth.userId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    if (uploadedPath) {
      await removeBpImageSafely(auth.supabase, uploadedPath);
    }
    if (error) {
      logBpDbError("updateBpLog", error);
      return { error: t("bp.unableToUpdate") };
    }
    return { error: t("bp.recordNotFound") };
  }

  if (existingImage && existingImage !== nextImage) {
    await removeBpImageSafely(auth.supabase, existingImage);
  }

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/trends");
  return { success: true };
}

export async function deleteBpLog(
  _prev: BpFormState,
  formData: FormData,
): Promise<BpFormState> {
  const t = await getTranslations("errors");
  const auth = await getAuthContext(t);
  if ("error" in auth) return { error: auth.error };

  const idResult = z.uuid().safeParse(formData.get("id"));
  if (!idResult.success) return { error: t("bp.invalidRecordId") };

  const { data, error } = await auth.supabase
    .from("blood_pressure_logs")
    .delete()
    .eq("id", idResult.data)
    .eq("user_id", auth.userId)
    .select("id, image")
    .maybeSingle();

  if (error) {
    logBpDbError("deleteBpLog", error);
    return { error: t("bp.unableToDelete") };
  }
  if (!data) return { error: t("bp.recordNotFound") };

  const deletedImage = (data as { id: string; image: string | null }).image;
  if (deletedImage) {
    await removeBpImageSafely(auth.supabase, deletedImage);
  }

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/trends");
  return { success: true };
}
