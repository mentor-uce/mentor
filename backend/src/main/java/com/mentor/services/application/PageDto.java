package com.mentor.services.application;

import java.util.List;

public record PageDto<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {
    public static <T> PageDto<T> of(List<T> allItems, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, size);
        long totalElements = allItems.size();
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);
        int fromIndex = Math.min(safePage * safeSize, allItems.size());
        int toIndex = Math.min(fromIndex + safeSize, allItems.size());
        List<T> content = allItems.subList(fromIndex, toIndex);
        boolean first = safePage == 0;
        boolean last = totalPages == 0 || safePage >= totalPages - 1;
        return new PageDto<>(content, safePage, safeSize, totalElements, totalPages, first, last);
    }
}
