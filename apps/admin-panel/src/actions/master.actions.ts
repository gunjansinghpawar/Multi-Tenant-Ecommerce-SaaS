"use server";

import { prisma } from "@commercex/database";

export async function getPhoneCountryCodesAction() {
  try {
    const codes = await prisma.phoneCountryCode.findMany({
      where: {
        status: "ACTIVE",
        isDeleted: false
      },
      select: {
        iso2: true,
        name: true,
        dialCode: true,
      },
      orderBy: {
        name: "asc"
      }
    });
    
    // Map to a format suitable for the PhoneInput component
    return {
      success: true,
      data: codes.map(c => ({
        code: c.dialCode,
        country: c.name 
      }))
    };
  } catch (error) {
    console.error("Failed to fetch phone country codes:", error);
    return { success: false, data: [] };
  }
}
