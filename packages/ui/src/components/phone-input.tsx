"use client";

import React, { forwardRef, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "./popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "./command";
import { Button } from "./button";
import { Input, InputProps } from "./input";
import { cn } from "@commercex/utils";
import { Check, ChevronsUpDown } from "lucide-react";

export interface PhoneInputProps extends Omit<InputProps, "value" | "onChange"> {
  value?: string;
  onChange?: (value: string) => void;
  defaultCountryCode?: string;
  countryCodes?: { code: string; country: string }[];
}

const DEFAULT_COUNTRY_CODES = [
  { code: "+1", country: "United States" },
  { code: "+44", country: "United Kingdom" },
  { code: "+91", country: "India" },
  { code: "+61", country: "Australia" },
  { code: "+81", country: "Japan" },
  { code: "+49", country: "Germany" },
  { code: "+33", country: "France" },
];

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ className, value = "", onChange, defaultCountryCode = "+1", countryCodes = DEFAULT_COUNTRY_CODES, ...props }, ref) => {
    // Parse initial value
    const initialCode = countryCodes.find(c => value.startsWith(c.code))?.code || defaultCountryCode;
    const initialNumber = value.startsWith(initialCode)
      ? value.slice(initialCode.length).trim()
      : value;

    const [countryCode, setCountryCode] = useState(initialCode);
    const [phoneNumber, setPhoneNumber] = useState(initialNumber);
    const [open, setOpen] = useState(false);

    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newNum = e.target.value;
      setPhoneNumber(newNum);
      onChange?.(`${countryCode} ${newNum}`);
    };

    const handleCodeChange = (newCode: string) => {
      setCountryCode(newCode);
      setOpen(false);
      onChange?.(`${newCode} ${phoneNumber}`);
    };

    const selectedCountry = countryCodes.find((c) => c.code === countryCode);

    return (
      <div className={cn("flex w-full items-center gap-2", className)}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-[180px] justify-between px-3"
            >
              {selectedCountry ? (
                <span className="truncate">{selectedCountry.code} {selectedCountry.country}</span>
              ) : (
                "Code..."
              )}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[300px] p-0" align="start">
            <Command>
              <CommandInput placeholder="Search code or country..." />
              <CommandList>
                <CommandEmpty>No code found.</CommandEmpty>
                <CommandGroup>
                  {countryCodes.map((c) => (
                    <CommandItem
                      key={c.country + c.code}
                      value={`${c.code} ${c.country}`}
                      onSelect={() => handleCodeChange(c.code)}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          countryCode === c.code ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {c.code} {c.country}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Input
          {...props}
          ref={ref}
          type="tel"
          value={phoneNumber}
          onChange={handleNumberChange}
          className="flex-1"
        />
      </div>
    );
  }
);

PhoneInput.displayName = "PhoneInput";
