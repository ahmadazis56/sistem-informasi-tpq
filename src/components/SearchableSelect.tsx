'use client';

import { useState, useRef, useEffect } from 'react';

interface Option {
  id: string | number;
  name: string;
  class?: string;
}

interface SearchableSelectProps {
  options: Option[];
  placeholder?: string;
  name: string;
  required?: boolean;
  defaultValue?: string | number;
  onSelect?: (value: string | number) => void;
}

export default function SearchableSelect({
  options,
  placeholder = '-- Pilih Santri --',
  name,
  required = false,
  defaultValue = '',
  onSelect
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedValue, setSelectedValue] = useState<string | number>(defaultValue);
  const [selectedLabel, setSelectedLabel] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (defaultValue) {
      const option = options.find(o => String(o.id) === String(defaultValue));
      if (option) {
        setSelectedValue(defaultValue);
        setSelectedLabel(option.class ? `${option.name} (${option.class})` : option.name);
      }
    } else {
      setSelectedValue('');
      setSelectedLabel('');
    }
  }, [defaultValue, options]);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(option =>
    option.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (option.class && option.class.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleSelect = (option: Option) => {
    setSelectedValue(option.id);
    const label = option.class ? `${option.name} (${option.class})` : option.name;
    setSelectedLabel(label);
    setSearchTerm('');
    setIsOpen(false);
    if (onSelect) {
      onSelect(option.id);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedValue('');
    setSelectedLabel('');
    setSearchTerm('');
    setIsOpen(false);
    if (onSelect) {
      onSelect('');
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Hidden input to pass value in standard HTML forms */}
      <input type="hidden" name={name} value={selectedValue} required={required} />

      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 border-[1.5px] border-[#D5D8CE] hover:border-[#1E2330]/50 text-[#1E2330] rounded-2xl focus-within:ring-2 focus-within:ring-[#D2E823] focus-within:border-[#1E2330] outline-none bg-white flex justify-between items-center cursor-pointer min-h-[50px] transition-all"
      >
        <div className="flex-grow pr-2">
          {isOpen ? (
            <input
              type="text"
              className="w-full outline-none text-[#1E2330] bg-transparent placeholder-[#8E9285] border-none p-0 focus:ring-0 text-sm font-medium"
              placeholder="Ketik untuk mencari nama..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className={`text-sm ${selectedLabel ? 'text-[#1E2330] font-bold' : 'text-[#8E9285] font-medium'}`}>
              {selectedLabel || placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 text-[#676B5F]">
          {selectedLabel && (
            <button
              type="button"
              onClick={handleClear}
              className="hover:text-[#D92D20] p-1 rounded-full hover:bg-[#FEE4E2] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
          <span className="material-symbols-outlined text-[20px] transition-transform duration-200">
            {isOpen ? 'expand_less' : 'expand_more'}
          </span>
        </div>
      </div>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-2 bg-white border-[1.5px] border-[#1E2330] rounded-2xl shadow-[0_14px_30px_-8px_rgba(30,35,48,0.18)] max-h-60 overflow-y-auto divide-y divide-[#F0F1EC] lt-enter">
          {filteredOptions.length === 0 ? (
            <div className="px-4 py-3 text-sm text-[#676B5F] text-center font-medium">
              Santri tidak ditemukan
            </div>
          ) : (
            filteredOptions.map((option) => {
              const isSelected = String(option.id) === String(selectedValue);
              return (
                <div
                  key={option.id}
                  onClick={() => handleSelect(option)}
                  className={`px-4 py-3 text-sm cursor-pointer flex justify-between items-center transition-colors ${
                    isSelected
                      ? 'bg-[#D2E823]/30 text-[#1E2330] font-bold'
                      : 'hover:bg-[#F3F3F1] text-[#1E2330]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1E2330]">{option.name}</span>
                    {option.class && (
                      <span className="text-xs bg-[#E8F8EC] text-[#254F1A] px-2.5 py-0.5 rounded-full border border-[#254F1A]/15 font-bold">
                        {option.class}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="material-symbols-outlined text-[#254F1A] text-[18px]">check_circle</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
